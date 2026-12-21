# DocChat frontend

The Next.js web app for the document chatbot: sign in, upload documents, and
chat with them. Setup and run instructions are in the
[project README](../README.md#frontend).

- `src/app/` – routes: `/` (workspace), `/login`, `/register`
- `src/components/` – UI components
- `src/lib/` – API client, auth state, and the document and chat hooks

```bash
npm run dev     # development server on http://localhost:3000
npm run lint
npm run build
```
