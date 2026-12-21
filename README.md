# DocChat — Document Chatbot with RAG

Upload your documents and ask questions about them. DocChat finds the most
relevant passages in your files, sends them to an LLM, and streams back an
answer that cites the passages it used.

It is a full-stack Retrieval-Augmented Generation (RAG) application: a FastAPI
backend with PostgreSQL + pgvector, and a Next.js frontend.

## Features

- **Chat with your documents** – upload PDF, DOCX or TXT files (up to 10 MB each) and ask questions in plain language.
- **Grounded answers with sources** – every answer lists the passages it was built from, with clickable citations such as `[1]`.
- **Streaming responses** – answers appear as they are generated, and can be stopped or retried.
- **Follow-up questions** – recent conversation turns are used for both retrieval and the answer.
- **Accounts and privacy** – email and password sign-up with JWT authentication; each user can only see, search and chat with their own documents.
- **Relevance cut-off** – passages that are not similar enough to the question are dropped, so off-topic questions get an honest "not found" instead of a guess.
- **Responsive UI** – works on desktop and mobile, and follows the system light or dark theme.

## How it works

```mermaid
flowchart LR
    subgraph Ingestion
        A["Upload PDF, DOCX or TXT"] --> B["Extract text"]
        B --> C["Split into chunks"]
        C --> D["Create embeddings"]
    end

    D --> E[("PostgreSQL + pgvector")]

    subgraph Answering
        Q["Question"] --> F["Embed question"]
        F --> G["Cosine similarity search"]
        G --> H["Prompt with numbered passages"]
        H --> I["Gemini"]
        I --> J["Streamed answer with citations"]
    end

    E --> G
```

1. **Ingest** – text is extracted from the uploaded file and split into chunks of 1,000 characters with a 200-character overlap.
2. **Embed** – each chunk is embedded locally with `sentence-transformers/all-MiniLM-L6-v2` (384 dimensions).
3. **Store** – chunks and their vectors are saved in PostgreSQL using the `pgvector` extension.
4. **Retrieve** – the question is embedded and compared with the signed-in user's chunks by cosine similarity. The top 5 chunks above the similarity threshold are kept.
5. **Generate** – the passages are numbered and sent to Gemini with the question. The answer is streamed to the browser together with its sources.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Backend | FastAPI, SQLAlchemy 2 (async), Alembic, Pydantic |
| Database | PostgreSQL with pgvector (for example Supabase) |
| Embeddings | Sentence Transformers (`all-MiniLM-L6-v2`), running locally on CPU |
| LLM | Google Gemini through the `google-genai` SDK |
| Auth | JWT access tokens (PyJWT), Argon2 password hashing |
| Document parsing | pypdf, python-docx |

## Project structure

```text
document-chatbot-rag/
├── backend/
│   ├── app/
│   │   ├── api/            # routes (auth, documents, chat) and dependencies
│   │   ├── core/           # settings and security (JWT, password hashing)
│   │   ├── database/       # async engine and session
│   │   ├── models/         # User, Document, DocumentChunk
│   │   ├── schemas/        # request and response models
│   │   ├── services/       # parsing, embeddings, retrieval, RAG, Gemini
│   │   └── main.py         # FastAPI application
│   ├── migrations/         # Alembic migrations
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── app/            # routes: / (workspace), /login, /register
    │   ├── components/     # sidebar, chat, messages, forms
    │   └── lib/            # API client, auth state, chat and document hooks
    ├── .env.example
    └── package.json
```

## Getting started

### Prerequisites

- Python 3.14
- Node.js 20.9 or newer
- A PostgreSQL database with the [pgvector](https://github.com/pgvector/pgvector) extension available (a free [Supabase](https://supabase.com) project works)
- A [Gemini API key](https://aistudio.google.com/apikey)

### Clone the repository

```bash
git clone https://github.com/Biren26/document-chatbot-rag.git
cd document-chatbot-rag
```

### Backend

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt

cd backend
cp .env.example .env              # then fill in the values (see Configuration)
../.venv/bin/alembic upgrade head # creates the tables
../.venv/bin/uvicorn app.main:app --reload
```

The API runs at <http://127.0.0.1:8000>, with interactive docs at
<http://127.0.0.1:8000/docs>. Click **Authorize** there to sign in with an
email and password and try the protected routes.

The first start downloads the embedding model from Hugging Face, so it takes
a little longer than later starts.

> **Existing database?** If the `documents` and `document_chunks` tables were
> created before migrations were added, mark them as migrated first:
>
> ```bash
> ../.venv/bin/alembic stamp 0001_baseline
> ../.venv/bin/alembic upgrade head
> ```

### Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>, create an account, upload a document and start
asking questions.

## Configuration

### Backend — `backend/.env`

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | – | Async SQLAlchemy URL, for example `postgresql+psycopg://USER:PASSWORD@HOST:5432/postgres` |
| `GEMINI_API_KEY` | yes | – | Gemini API key |
| `GEMINI_MODEL` | yes | – | Gemini model name, for example `gemini-3.8-flash` |
| `JWT_SECRET_KEY` | yes | – | Secret used to sign access tokens, at least 32 characters |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | no | `10080` (7 days) | Lifetime of an access token |
| `CORS_ORIGINS` | no | `["http://localhost:3000","http://127.0.0.1:3000"]` | JSON list of origins allowed to call the API from a browser |
| `EMBEDDING_MODEL` | no | `sentence-transformers/all-MiniLM-L6-v2` | Sentence Transformers model. The database column is 384-dimensional, so a different model must produce 384-dimensional vectors |
| `RETRIEVAL_TOP_K` | no | `5` | Maximum number of passages given to the model |
| `RETRIEVAL_MIN_SIMILARITY` | no | `0.2` | Passages below this cosine similarity are not used |
| `PROJECT_NAME` | no | `Document Chatbot API` | Title shown in the API docs |

Generate a JWT secret with:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(48))"
```

### Frontend — `frontend/.env.local` (optional)

| Variable | Default | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://127.0.0.1:8000/api/v1` | Base URL of the backend, including the `/api/v1` prefix |

The origin the frontend is served from must be listed in the backend's
`CORS_ORIGINS`.

## API reference

All routes are under `/api/v1`. Everything except register and login requires
an `Authorization: Bearer <token>` header.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/auth/register` | Create an account. Returns an access token and the user |
| `POST` | `/auth/login` | Sign in with form fields `username` (the email) and `password` |
| `GET` | `/auth/me` | The signed-in user |
| `POST` | `/documents/upload` | Upload and index a PDF, DOCX or TXT file |
| `GET` | `/documents` | List your documents |
| `GET` | `/documents/search?question=…` | The passages most relevant to a question |
| `DELETE` | `/documents/{id}` | Delete a document and its passages |
| `POST` | `/chat/ask` | Answer a question. Returns the answer and its sources |
| `POST` | `/chat/stream` | Same as `/chat/ask`, streamed as server-sent events |

`/chat/ask` and `/chat/stream` accept:

```json
{
  "question": "How often must the filter be flushed?",
  "history": [
    { "role": "user", "content": "What is the Zephyr-9?" },
    { "role": "assistant", "content": "It is an irrigation controller [1]." }
  ]
}
```

`history` is optional. `/chat/stream` responds with these events, in order:

| Event | Data | Meaning |
| --- | --- | --- |
| `sources` | `{"sources": [...]}` | The passages found for the question, sent once at the start |
| `token` | `{"text": "..."}` | The next piece of the answer, sent many times |
| `done` | `{}` | The answer is complete |
| `error` | `{"detail": "..."}` | The model could not answer, sent instead of `done` |

## Development

Frontend checks, run from `frontend/`:

```bash
npm run lint
npm run build
```

Database migrations, run from `backend/`:

```bash
# Check that the models and the database schema match
../.venv/bin/alembic check

# Create a migration after changing a model, then apply it
../.venv/bin/alembic revision --autogenerate -m "describe the change"
../.venv/bin/alembic upgrade head
```

## Limitations

- Scanned PDFs without a text layer are not supported, because there is no OCR.
- Conversations are kept in the browser only and are cleared when the page reloads.
- Chunking is by fixed character count and does not follow sentence or section boundaries.
- Vector search is exact, without an approximate index. This is accurate and fast for personal document sets, but would need an index for very large ones.
- The access token is stored in the browser's `localStorage`.
