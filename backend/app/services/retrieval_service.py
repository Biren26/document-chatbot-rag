from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.document_chunk import DocumentChunk
from app.services.embedding_service import embedding_service


async def retrieve_chunks(
    question: str,
    db: AsyncSession,
    top_k: int = 5
):

    # 1. Convert question into embedding
    question_embedding = (
        embedding_service.generate_embeddings([question])[0]
    )

    # 2. Calculate cosine distance
    distance = DocumentChunk.embedding.cosine_distance(
        question_embedding
    )

    # 3. Find most relevant chunks
    query = (
        select(DocumentChunk)
        .order_by(distance)
        .limit(top_k)
    )

    result = await db.execute(query)

    chunks = result.scalars().all()

    return chunks