import logging
from uuid import UUID

from fastapi import (
    APIRouter,
    UploadFile,
    File,
    Depends,
    HTTPException,
    Query,
    Response,
    status,
)
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.document import Document
from app.models.document_chunk import DocumentChunk
from app.models.user import User
from app.schemas.document import (
    DocumentResponse,
    SearchResponse,
    SearchResult,
)
from app.services.document_service import extract_text, split_text
from app.services.embedding_service import embedding_service
from app.services.retrieval_service import retrieve_chunks


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/documents",
    tags=["Documents"]
)

ALLOWED_TYPES = ["pdf", "docx", "txt"]
MAX_FILE_SIZE = 10 * 1024 * 1024


def process_document(file_bytes: bytes, file_type: str):

    # Extract document text
    text = extract_text(file_bytes, file_type)

    # Split text into chunks
    chunks = split_text(text)

    # Generate embeddings
    embeddings = embedding_service.generate_embeddings(chunks)

    return chunks, embeddings


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED
)
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):

    filename = file.filename or ""

    file_type = filename.rsplit(".", 1)[-1].lower()

    if file_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, DOCX and TXT files are supported"
        )

    file_bytes = await file.read()

    if not file_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File size must not exceed 10 MB"
        )

    try:

        # Parsing and embedding are CPU-bound, so they run off the event loop
        chunks, embeddings = await run_in_threadpool(
            process_document,
            file_bytes,
            file_type
        )

        # Save document information
        document = Document(
            user_id=current_user.id,
            filename=filename,
            file_type=file_type
        )

        db.add(document)
        await db.flush()

        # Save document chunks and vectors
        for index, (chunk, embedding) in enumerate(
            zip(chunks, embeddings)
        ):

            db_chunk = DocumentChunk(
                document_id=document.id,
                content=chunk,
                chunk_index=index,
                embedding=embedding
            )

            db.add(db_chunk)

        await db.commit()
        await db.refresh(document)

    except ValueError as error:

        await db.rollback()

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception:

        await db.rollback()

        logger.exception("Processing of %r failed", filename)

        raise HTTPException(
            status_code=500,
            detail="Document processing failed"
        )

    return DocumentResponse(
        id=document.id,
        filename=document.filename,
        file_type=document.file_type,
        created_at=document.created_at,
        chunk_count=len(chunks)
    )


@router.get("", response_model=list[DocumentResponse])
async def list_documents(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):

    query = (
        select(Document, func.count(DocumentChunk.id))
        .outerjoin(
            DocumentChunk,
            DocumentChunk.document_id == Document.id
        )
        .where(Document.user_id == current_user.id)
        .group_by(Document.id)
        .order_by(Document.created_at.desc())
    )

    result = await db.execute(query)

    return [
        DocumentResponse(
            id=document.id,
            filename=document.filename,
            file_type=document.file_type,
            created_at=document.created_at,
            chunk_count=chunk_count
        )
        for document, chunk_count in result.all()
    ]


@router.get("/search", response_model=SearchResponse)
async def search_documents(
    question: str = Query(..., min_length=1, max_length=5000),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):

    chunks = await retrieve_chunks(
        question=question,
        db=db,
        user_id=current_user.id
    )

    return SearchResponse(
        question=question,
        results=[
            SearchResult(
                chunk_id=chunk.chunk_id,
                document_id=chunk.document_id,
                filename=chunk.filename,
                content=chunk.content,
                chunk_index=chunk.chunk_index,
                similarity=chunk.similarity
            )
            for chunk in chunks
        ]
    )


@router.delete(
    "/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
async def delete_document(
    document_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):

    # Chunks are removed by the database through ON DELETE CASCADE
    result = await db.execute(
        delete(Document)
        .where(Document.id == document_id)
        .where(Document.user_id == current_user.id)
    )

    await db.commit()

    if result.rowcount == 0:
        raise HTTPException(
            status_code=404,
            detail="Document not found"
        )

    return Response(status_code=status.HTTP_204_NO_CONTENT)
