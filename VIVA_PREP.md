# 🎓 Viva Preparation Guide — University Knowledge Retrieval System

**Project Title:** AI-Based University Knowledge Management and Intelligent Document Retrieval System  
**Course:** Minor Project-I (`10214CS601`), Summer 2026–2027  
**Department:** CSE (AI & DS) / CSE (Core), School of Computing — Vel Tech University  
**Team:** Abinaya E V (`VTU28326`), Tanushree C (`VTU27935`), Sangeetha V (`VTU28271`)  
**Supervisor:** Ms. D. Hemalatha

---

## 1. Problem Statement & Motivation
Universities generate large volumes of academic and administrative documents daily — exam timetables, circulars, syllabi, newsletters, AICTE/NAAC records, and research guidelines.  
Traditional keyword search or manual folder browsing fails when users don't know exact filenames or wording.

**Our Solution:** A centralized, role-aware **Retrieval-Augmented Generation (RAG)** web platform where students, faculty, and administrators ask questions in natural language and receive **source-cited, grounded answers** in real time.

---

## 2. High-Level System Architecture

```
User (React + Vite UI)
   │  JWT + Query (SSE)
   ▼
FastAPI Backend (:8000) ──► SQLite (app.db): Users, Docs, Chats, Messages, Feedback
   │
   ├──► Chroma Vector Store (nomic-embed-text embeddings, role-filtered)
   │       └── Fallback if Ollama offline: BM25Okapi keyword index
   │
   └──► LLM (Google Gemini API / Local Ollama llama3.2:3b)
           └── Streams tokens + source citations + 3 follow-up questions
```

---

## 3. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React + Vite, `react-markdown`, `remark-gfm`, `lucide-react` | Chat UI, SSE token streaming, dark mode, drag-and-drop upload, feedback & follow-up chips |
| **Backend API** | FastAPI + Uvicorn | REST & Server-Sent Events (SSE) endpoints for auth, documents, conversations, feedback |
| **Relational DB** | SQLite + SQLAlchemy (`backend/data/app.db`) | Users, document metadata + summaries, conversations, messages, message feedback |
| **Vector Store** | Chroma (`backend/data/vectorstore`, `university_docs`) | Stores chunk embeddings + role/category metadata for semantic search |
| **Embeddings** | Ollama (`nomic-embed-text`) | Converts document chunks and user queries into dense vectors |
| **LLM Inference** | Google Gemini (`ChatGoogleGenerativeAI`) or local Ollama (`llama3.2:3b`) | Generates grounded answers, document summaries, and follow-up questions |
| **Orchestration** | LangChain (`langchain`, `langchain-community`, `langchain-chroma`, `langchain-ollama`) | Document loaders, text splitters, prompt templates, streaming |
| **OCR & Fallback** | `pytesseract` / `RapidOCR` + `pdf2image` / `pypdfium2`, `rank_bm25` | Scanned PDF/image text extraction + offline BM25 retrieval fallback |
| **Auth & Security** | JWT (`python-jose`) + `bcrypt` | Stateless authentication and role-based access control (`student`, `faculty`, `admin`) |

---

## 4. How the RAG Pipeline Works

### A. Document Ingestion Pipeline (`load_and_split` + `index_document` in `backend/app/rag.py`)
1. **Upload / Batch Ingest:** Authorized users (`faculty` / `admin`) upload `.pdf`, `.docx`, `.txt`, or `.md` files via the web UI (`POST /documents/upload`) or the batch CLI (`backend/scripts/ingest_local_docs.py`).
2. **Parsing & OCR:**
   - `.pdf` → `PyPDFLoader` (if extracted text < 100 chars, automatically runs OCR via Tesseract or RapidOCR).
   - `.docx` → `Docx2txtLoader`
   - `.txt` / `.md` → `TextLoader`
3. **Chunking:**
   - Standard documents: `RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=120)` preserves context across chunk boundaries.
   - Pipe-delimited `.txt` tables (e.g. exam timetables): `_split_table_txt()` keeps the table header attached to every 12-line group with 2-line overlap.
4. **Metadata Tagging & Embedding:**
   - Each chunk is tagged with `doc_id`, `filename`, `category`, and `allowed_roles`.
   - Embedded using `nomic-embed-text` and persisted in Chroma.
5. **Auto-Summary:** `generate_summary()` creates a concise 2–3 sentence summary saved to `documents.summary` (with extractive fallback if the LLM is offline).

### B. Query & Streaming Pipeline (`retrieve_for_chat` + `stream_chat_tokens`)
1. User submits a question (optionally filtered by category: `Academics`, `Examinations`, `Administration`, `Research`, `Departments`, `Student Activities`).
2. **Retrieval + RBAC Enforcement:** Top candidates are retrieved from Chroma (or `BM25Okapi` fallback if Ollama is offline) and **filtered by `user.role`** against `allowed_roles` *before* reaching the LLM.
3. **Prompting & Streaming:** `CHAT_RAG_PROMPT` injects retrieved context + last `6` conversation turns (`HISTORY_TURNS = 6`) and instructs the LLM to answer **only** from the provided context. Tokens stream via SSE (`text/event-stream`).
4. **Post-Response:** Saves assistant message + cited `sources_json` to SQLite, and generates up to 3 **suggested follow-up questions** (`generate_followup_questions`).

---

## 5. Database Schema (`backend/app/db.py`)

| Table | Key Columns | Purpose |
|---|---|---|
| `users` | `id`, `email`, `hashed_password`, `role`, `created_at` | User accounts & roles (`student`, `faculty`, `admin`) |
| `documents` | `id`, `filename`, `stored_path`, `category`, `uploaded_by`, `allowed_roles`, `summary`, `uploaded_at` | Uploaded/indexed document registry (50 Vel Tech docs pre-indexed) |
| `conversations` | `id`, `user_email`, `title`, `created_at`, `updated_at` | Per-user chat sessions |
| `messages` | `id`, `conversation_id`, `role`, `content`, `sources_json`, `created_at` | Chat messages and cited source metadata |
| `message_feedback` | `id`, `message_id`, `user_email`, `rating` (`1` / `-1`), `created_at` | User helpfulness ratings on assistant replies |

---

## 6. Key API Endpoints (`backend/app/main.py`)

- **Auth:** `POST /auth/signup` (enforces `student` role), `POST /auth/login` (returns JWT + role)
- **Documents:** `GET /categories`, `GET /documents`, `POST /documents/upload` (`faculty`/`admin`), `DELETE /documents/{doc_id}` (`faculty`/`admin`)
- **Chat & RAG:** `POST /query`, `GET/POST /conversations`, `GET/DELETE /conversations/{convo_id}`, `POST /conversations/{convo_id}/messages` (SSE stream)
- **Feedback & Health:** `POST /feedback`, `GET /health`

---

## 7. Key Features & Improvements Implemented
1. **Security Hardening:** Signup always assigns `student` role on the backend and removes self-assigned `admin` from the signup UI.
2. **Multi-turn Conversational Memory:** Passes recent conversation turns so follow-up questions ("when is it due?") work naturally.
3. **OCR Support for Scanned PDFs & Images:** Dual Tesseract + RapidOCR pipeline handles non-selectable scanned circulars.
4. **Resilient Fallback Engine:** If Ollama is unavailable, `BM25Okapi` + extractive answering keeps search functional.
5. **UX Enhancements:** Streaming responses, copy button on code blocks, drag-and-drop upload with auto-summary, 👍/👎 feedback buttons, suggested follow-up chips, and dark mode.
6. **Batch Local Ingestion:** `backend/scripts/ingest_local_docs.py` (and `.\start_chatbot.ps1 -Ingest`) recursively ingests local folders while skipping duplicates.

---

## 8. Common Viva Questions & Model Answers

### Q1: Why did you use RAG instead of fine-tuning an LLM?
**Answer:** Fine-tuning is expensive, requires retraining whenever a new circular or exam schedule is released, and still risks hallucinating dates/fees. RAG keeps institutional documents in a vector database (Chroma) and injects only the relevant chunks at query time — so new documents become searchable immediately after upload, and every answer is grounded with source citations.

### Q2: How do you prevent hallucinations?
**Answer:** Three layers:
1. Low LLM temperature (`0.1`–`0.2`).
2. Strict system prompt (`CHAT_RAG_PROMPT`) instructing the model to answer *only* using retrieved context and say "I don't have enough information" otherwise.
3. Source citations attached to every response so users can verify the exact document.

### Q3: How is Role-Based Access Control (RBAC) enforced?
**Answer:** RBAC is enforced at both the API layer (`require_role("faculty", "admin")` on upload/delete) and the **retrieval layer**: every chunk in Chroma carries `allowed_roles` metadata, and chunks are filtered against the logged-in user's JWT role *before* being passed to the LLM, preventing restricted content from leaking into generated answers.

### Q4: Why `chunk_size=800` and `chunk_overlap=120`?
**Answer:** 800 characters (~150–200 tokens) is small enough for precise semantic matching in `nomic-embed-text`, while the 120-character overlap prevents sentences or key details (like dates/fees) split across a boundary from losing context. For pipe-delimited timetable `.txt` files, we use header-preserving line chunking (`_split_table_txt`) so column headers stay with every row group.

### Q5: What happens if the local LLM/Ollama service goes down?
**Answer:** `rag.py` detects Ollama availability via `/api/version` and automatically falls back to an in-memory `BM25Okapi` keyword/term-bonus retriever over `chroma.sqlite3` paired with an extractive answer generator, so the system degrades gracefully instead of crashing.

### Q6: How do you handle scanned PDFs?
**Answer:** During ingestion, if `PyPDFLoader` extracts fewer than 100 characters, `load_and_split()` treats the PDF as scanned, renders pages to images via `pdf2image` / `pypdfium2`, and extracts text using Tesseract OCR (with `RapidOCR` as a pure-Python fallback).
