from dataclasses import dataclass
from uuid import UUID

from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.document import Document
from app.models.document_chunk import DocumentChunk
from app.services.embedding_service import embedding_service


@dataclass
class RetrievedChunk:
    chunk_id: UUID
    document_id: UUID
    filename: str
    content: str
    chunk_index: int
    similarity: float


async def retrieve_chunks(
    question: str,
    db: AsyncSession,
    user_id: UUID,
    top_k: int | None = None,
    min_similarity: float | None = None
) -> list[RetrievedChunk]:

    if top_k is None:
        top_k = settings.RETRIEVAL_TOP_K

    if min_similarity is None:
        min_similarity = settings.RETRIEVAL_MIN_SIMILARITY

    # 1. Convert question into embedding (CPU-bound, so off the event loop)
    embeddings = await run_in_threadpool(
        embedding_service.generate_embeddings,
        [question]
    )

    # 2. Calculate cosine distance
    distance = DocumentChunk.embedding.cosine_distance(
        embeddings[0]
    )

    # 3. Find the most relevant chunks among this user's documents,
    #    dropping the ones too dissimilar to be useful context
    query = (
        select(DocumentChunk, Document.filename, distance)
        .join(Document, Document.id == DocumentChunk.document_id)
        .where(Document.user_id == user_id)
        .where(distance <= 1 - min_similarity)
        .order_by(distance)
        .limit(top_k)
    )

    result = await db.execute(query)

    return [
        RetrievedChunk(
            chunk_id=chunk.id,
            document_id=chunk.document_id,
            filename=filename,
            content=chunk.content,
            chunk_index=chunk.chunk_index,
            similarity=round(1 - chunk_distance, 4)
        )
        for chunk, filename, chunk_distance in result.all()
    ]
