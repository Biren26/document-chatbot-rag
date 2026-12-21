from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=20000)


class QuestionRequest(BaseModel):
    question: str = Field(
        ...,
        min_length=1,
        max_length=5000,
        description="Question about the uploaded documents"
    )

    history: list[ChatMessage] = Field(
        default_factory=list,
        max_length=50,
        description="Earlier messages of this conversation, oldest first"
    )


class Source(BaseModel):
    index: int = Field(description="Number the answer uses to cite this excerpt")
    document_id: UUID
    filename: str
    chunk_index: int
    content: str
    similarity: float


class AnswerResponse(BaseModel):
    question: str
    answer: str
    sources: list[Source]
