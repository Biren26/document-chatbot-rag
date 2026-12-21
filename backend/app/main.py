from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.config import settings
from app.database.session import  engine

# Import models so SQLAlchemy knows about them
from app.models import User, Document, DocumentChunk

from app.api.routes import auth, documents, chat


@asynccontextmanager
async def lifespan(app: FastAPI):

    # async with engine.begin() as connection:

    #     # pgvector must be enabled before the embedding column can be created.
    #     # Supabase keeps extensions in the "extensions" schema.
    #     await connection.execute(
    #         text("CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions")
    #     )

    #     # Create database tables during initial development
    #     await connection.run_sync(Base.metadata.create_all)

    yield

     # Close Gemini client
    from app.services.llm_service import llm_service
    await llm_service.close()

    await engine.dispose()


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Document Chatbot using RAG",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"]
)


@app.get("/")
def root():

    return {
        "message": "Document Chatbot API is running",
        "status": "success"
    }


@app.get("/health")
def health_check():

    return {
        "status": "healthy"
    }


app.include_router(
    auth.router,
    prefix="/api/v1"
)

app.include_router(
    documents.router,
    prefix="/api/v1"
)

app.include_router(
    chat.router,
    prefix="/api/v1"
)