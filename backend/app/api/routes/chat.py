import json

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.chat import QuestionRequest, AnswerResponse, Source
from app.services.llm_service import LLMError
from app.services.rag_service import rag_service


router = APIRouter(
    prefix="/chat",
    tags=["Chat"]
)


async def find_sources(
    request: QuestionRequest,
    user: User,
    db: AsyncSession
) -> list[Source]:

    sources = await rag_service.retrieve_sources(
        question=request.question,
        db=db,
        user_id=user.id,
        history=request.history
    )

    # Hand the connection back to the pool before the slow model call
    await db.commit()

    return sources


@router.post("/ask", response_model=AnswerResponse)
async def ask_question(
    request: QuestionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    sources = await find_sources(request, current_user, db)

    try:
        answer = await rag_service.generate_answer(
            question=request.question,
            sources=sources,
            history=request.history
        )
    except LLMError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error)
        )

    return AnswerResponse(
        question=request.question,
        answer=answer,
        sources=sources
    )


def sse_event(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


@router.post(
    "/stream",
    response_class=StreamingResponse,
    responses={
        200: {
            "description": (
                "Server-sent events: one `sources` event, then `token` "
                "events with the answer text, then `done` or `error`."
            ),
            "content": {"text/event-stream": {}}
        }
    }
)
async def stream_answer(
    request: QuestionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    sources = await find_sources(request, current_user, db)

    async def events():

        yield sse_event(
            "sources",
            {
                "sources": [
                    source.model_dump(mode="json")
                    for source in sources
                ]
            }
        )

        try:
            async for text in rag_service.stream_answer(
                question=request.question,
                sources=sources,
                history=request.history
            ):
                yield sse_event("token", {"text": text})

        except LLMError as error:
            yield sse_event("error", {"detail": str(error)})
            return

        yield sse_event("done", {})

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no"
        }
    )
