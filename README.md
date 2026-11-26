# University Knowledge Retrieval System (Prototype)

Local RAG system: Ollama (LLM + embeddings) + LangChain + Chroma vector store,
FastAPI backend, React frontend. See [PRD.md](PRD.md) for full requirements
and architecture.

## Prerequisites (already set up on this machine)

- Python 3.10
- Node.js 22
- [Ollama](https://ollama.com) running locally, with models pulled:
  - `ollama pull llama3.2:3b` (generation)
  - `ollama pull nomic-embed-text` (embeddings)

## 🚀 1-Click Startup (Recommended)

Simply double-click `start_chatbot.bat` (or execute it in terminal):

```cmd
start_chatbot.bat
```

This automated runner will:
1. Verify Python 3.10+ and automatically set up `backend\venv` + requirements.
2. Verify Node.js and install `frontend\node_modules` if missing.
3. Check Ollama and auto-download `nomic-embed-text` and `llama3.2:3b` if needed.
4. Launch the FastAPI Backend (`http://127.0.0.1:8000`) and Vite Frontend (`http://localhost:5173`).
5. Open your default browser directly to the chatbot UI.

To stop the services, simply double-click `stop_chatbot.bat`.

---

## 🛠 Manual Setup (Optional)

```
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs at http://localhost:8000/docs

## Frontend

```
cd frontend
npm install
npm run dev
```

Opens at http://localhost:5173 (proxies `/api` to the backend on :8000).

## Usage

1. Sign up as `admin` or `faculty` to get upload access, or `student` for
   search-only access. Demo login: `admin_test@example.com` / `test1234`.
2. Log in — you land in a ChatGPT/Claude-style chat interface.
3. Start a new chat and ask questions in natural language. Answers stream
   token-by-token, are grounded in indexed documents, and cite their sources.
   Follow-up questions within the same conversation carry context.
4. (faculty/admin) Click "Upload document" in the sidebar to add a
   `.pdf`, `.docx`, or `.txt` file into a category — it's parsed, chunked,
   embedded, and indexed automatically.
5. Past conversations are listed in the sidebar and can be reopened or
   deleted.

## Demo corpus

`backend/seed_documents.py` uploads a set of **real, publicly hosted Vel Tech
University documents** (downloaded from veltech.edu.in) into the system —
exam timetables, working-hours and re-evaluation circulars, department exam
schedules, and a Ph.D. synopsis circular. A few were scanned/image PDFs with
no extractable text; those have a transcribed `.txt` companion in
`backend/data/samples/downloaded/` that gets indexed instead (no OCR
dependency needed for the prototype). Run it once the backend is up:

```
cd backend
venv\Scripts\python.exe seed_documents.py
```

## Notes on this prototype

- SQLite stores users, documents, and now **conversations/messages** (swap
  for Postgres in a production setup).
- Chroma is used as the vector store, persisted to `backend/data/vectorstore`.
- Access control is enforced by filtering retrieved chunks against the
  requesting user's role before they're passed to the LLM.
- Chat responses stream via Server-Sent Events (`POST
  /conversations/{id}/messages`); the last 6 messages of a conversation are
  included as context for follow-up questions.
- `llama3.2:3b` was chosen as a generation model that fits comfortably on a
  6GB GPU; swap `LLM_MODEL` in `backend/.env` for a larger model if more VRAM
  is available.
