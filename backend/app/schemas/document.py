from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class DocumentResponse(BaseModel):

    id: UUID
    filename: str
    file_type: str
    created_at: datetime
    chunk_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class SearchResult(BaseModel):

    chunk_id: UUID
    document_id: UUID
    filename: str
    content: str
    chunk_index: int
    similarity: float


class SearchResponse(BaseModel):

    question: str
    results: list[SearchResult]
