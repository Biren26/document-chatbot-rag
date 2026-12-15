from uuid import UUID

from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.session import get_db
from app.models.document import Document
from app.models.document_chunk import DocumentChunk
from app.schemas.document import DocumentResponse
from app.services.document_service import extract_text, split_text
from app.services.embedding_service import embedding_service
from app.services.retrieval_service import retrieve_chunks



router = APIRouter(
    prefix="/documents",
    tags=["Documents"]
)


@router.post("/upload", response_model=DocumentResponse)
async def upload_document(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db)
):

    allowed_types = ["pdf", "docx", "txt"]

    filename = file.filename or ""

    file_type = filename.rsplit(".", 1)[-1].lower()

    if file_type not in allowed_types:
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

    if len(file_bytes) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="File size must not exceed 10 MB"
        )

    try:

        # Extract document text
        text = extract_text(file_bytes, file_type)

        # Split text into chunks
        chunks = split_text(text)

        # Generate embeddings
        embeddings = embedding_service.generate_embeddings(chunks)

        # Save document information
        document = Document(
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

        return document

    except ValueError as error:

        await db.rollback()

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception:

        await db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Document processing failed"
        )

@router.get("/search")
async def search_documents(
    question: str,
    db: AsyncSession = Depends(get_db)
):

    chunks = await retrieve_chunks(
        question=question,
        db=db,
        top_k=5
    )

    return {
        "question": question,
        "results": [
            {
                "chunk_id": str(chunk.id),
                "document_id": str(chunk.document_id),
                "content": chunk.content,
                "chunk_index": chunk.chunk_index
            }
            for chunk in chunks
        ]
    }