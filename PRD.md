# PRD: AI-Based University Knowledge Management and Intelligent Document Retrieval System

**Project Type:** Minor Project-I (10214CS601), Summer 2026–2027
**Department:** CSE (AI & DS) / CSE (Core), School of Computing
**Team:** Abinaya E V (VTU28326, 24UECS1106), Tanushree C (VTU27935, 24UECS0333), Sangeetha V (VTU28271, 24UECS1370)
**Supervisor:** Ms. D. Hemalatha
**Document status:** Draft v2.0 (technical architecture added — Ollama / RAG / LangChain)

---

## 1. Problem Statement

Universities generate and store large volumes of academic and administrative content daily — research papers, study materials, circulars, exam schedules, project reports, notices, rules, and institutional records. As this volume grows, students, faculty, researchers, and administrators struggle to locate the information they need. Manual search across scattered files and folders is slow, relies on knowing exact filenames or keywords, and often causes important information to be missed entirely.

## 2. Goal

Build a centralized, AI-powered platform that lets university stakeholders **ask questions in natural language** and receive grounded, source-cited answers drawn from institutional documents — instead of relying on manual folder browsing or exact-keyword search — while giving authorized users a structured way to upload, categorize, and manage those documents.

## 3. Target Users

| User Type | Needs |
|---|---|
| Students | Quickly find study materials, circulars, exam schedules, notices |
| Faculty | Retrieve research papers, department records, teaching materials |
| Researchers | Search prior project reports and research documents |
| Administrators | Manage, organize, and publish institutional records; control access |

## 4. Scope

### 4.1 In Scope
- Natural-language query interface for document search and Q&A (RAG-based, not keyword match)
- AI-driven retrieval engine that understands query intent, retrieves relevant chunks, and generates a grounded answer with source citations
- Document upload, categorization, and organization by domain: academics, examinations, administration, research, departments, student activities
- Role-based access for authorized users (upload/manage) vs. general users (search/view)
- Centralized repository replacing scattered file/folder storage
- Fully local/self-hosted AI inference (no paid third-party LLM API dependency), suited to a college project budget and data-privacy requirements

### 4.2 Out of Scope (for this Minor Project phase)
- Real-time collaborative document editing
- Integration with external university ERP/ID systems (unless explicitly required later)
- Mobile native applications (web-first)
- Multi-language / regional language query support (English-only for v1)
- Multi-turn conversational memory across sessions (single-turn Q&A per query for v1; can be extended)

## 5. Core Features

1. **Natural Language Query & Search (RAG-powered)**
   User submits a question in plain language (e.g., "When is the semester exam timetable released?"). The system retrieves the most relevant document chunks via semantic search and generates a concise, grounded answer, citing the source document(s).

2. **Intelligent Document Retrieval**
   Semantic (embedding-based) retrieval over an indexed vector store, ranked by similarity to the query — not dependent on exact keyword matches.

3. **Document Upload & Management**
   Authorized users (faculty/admin) upload new documents; the system automatically parses, chunks, embeds, and indexes them, and assigns them to categories/departments/areas.

4. **Categorization & Organization**
   Documents are structured under areas such as: Academics, Examinations, Administration, Research, Departments, Student Activities — enabling both browsing and filtered/scoped semantic search (e.g., "search only within Examinations").

5. **Centralized Access Portal**
   Single web platform replacing dispersed file storage, accessible to all defined user roles.

6. **Access Control**
   Differentiated permissions: general users can search/view; authorized users can upload/edit/organize/delete. Retrieval is also scoped so users only see answers sourced from documents they're permitted to access.

7. **Source-Grounded Answers with Citations**
   Every generated answer references the specific document(s)/section(s) it was derived from, reducing hallucination risk and letting users verify the source.

## 6. Technical Architecture

### 6.1 High-Level Approach: Retrieval-Augmented Generation (RAG)

Rather than fine-tuning a model on university data, the system uses **RAG**: at query time, relevant document chunks are retrieved from a vector store and injected into the LLM's prompt as context, so the model answers *grounded in actual institutional documents* instead of relying on parametric memory. This is the standard, resource-appropriate approach for a project-scale deployment and avoids hallucinated or outdated answers.

```
                     ┌─────────────────────────────────────────────────┐
                     │                  INGESTION PIPELINE               │
                     │                                                   │
  Documents  ───▶  Document Loader ─▶ Chunking ─▶ Embedding Model ─▶ Vector Store
 (PDF/DOCX/         (LangChain          (RecursiveChar    (Ollama:      (Chroma /
  TXT/PPT)           loaders)            TextSplitter)     nomic-embed-  FAISS)
                                                             text)
                     └─────────────────────────────────────────────────┘

                     ┌─────────────────────────────────────────────────┐
                     │                    QUERY PIPELINE                 │
                     │                                                   │
  User Query ─▶ Embed Query ─▶ Vector Similarity Search ─▶ Top-k Chunks
                (same embed                (Chroma/FAISS)         │
                 model)                                            ▼
                                                        LangChain RAG Chain
                                                     (prompt template + context)
                                                                    │
                                                                    ▼
                                                     Ollama LLM (e.g. llama3.1 /
                                                        mistral / phi3, local)
                                                                    │
                                                                    ▼
                                              Answer + Cited Source Documents
                     └─────────────────────────────────────────────────┘
```

### 6.2 Proposed Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| LLM Inference | **Ollama** (local runtime) | Runs open-weight LLMs (e.g., `llama3.1:8b`, `mistral`, `phi3`) locally — no API cost, data stays on-premise/self-hosted |
| Embedding Model | Ollama-served embedding model (e.g., `nomic-embed-text`) or `sentence-transformers` | Converts document chunks and queries into vector representations for semantic search |
| Orchestration | **LangChain** (Python) | Document loaders, text splitters, RAG chain composition, prompt templates, retriever abstraction |
| Vector Database | **Chroma** (or FAISS for lighter-weight/offline needs) | Stores and indexes document embeddings; performs similarity search |
| Backend API | **FastAPI** (Python) | REST endpoints for query, upload, auth, document management |
| Metadata / Relational DB | **PostgreSQL** or **SQLite** (prototype) | Stores document metadata, categories, user accounts, roles, access logs |
| Frontend | **React** (or simple server-rendered UI for MVP) | Search interface, upload dashboard, category browsing, admin panel |
| Authentication | JWT-based auth with role claims (student/faculty/admin) | Session handling and role-based access control |
| Document Parsing | `pypdf` / `unstructured` / `python-docx` (via LangChain loaders) | Extracts text from PDF, DOCX, PPT, TXT source files |
| Deployment (prototype) | Docker Compose (FastAPI + Chroma + Ollama containers) | Reproducible local/demo deployment |

> Ollama and the LLM/embedding models run entirely on local hardware (or a college server), which fits an academic project's budget and avoids sending institutional documents to a third-party cloud LLM API — an explicit privacy/cost advantage worth calling out in the report.

### 6.3 Ingestion Pipeline (Document → Searchable Knowledge)

1. **Upload** — Authorized user uploads a document via the web UI, selecting a category (Academics / Examinations / Administration / Research / Departments / Student Activities).
2. **Load & Parse** — LangChain document loaders extract raw text (`PyPDFLoader`, `Docx2txtLoader`, `UnstructuredFileLoader`, etc.).
3. **Chunk** — `RecursiveCharacterTextSplitter` splits text into overlapping chunks (e.g., ~500–1000 tokens, ~10–15% overlap) to preserve context across boundaries.
4. **Embed** — Each chunk is embedded using an Ollama-served embedding model.
5. **Store** — Embeddings + chunk text + metadata (source filename, category, uploader, upload date, access-role tags) are written to the Chroma vector store; document-level metadata is also written to the relational DB.

### 6.4 Query Pipeline (Question → Grounded Answer)

1. User submits a natural-language question via the search UI.
2. Query is embedded with the same embedding model used during ingestion.
3. Vector store performs a similarity search (cosine similarity / approximate nearest neighbor) to retrieve the top-k most relevant chunks, optionally filtered by category or the user's access role (metadata filtering).
4. LangChain assembles a RAG prompt: system instructions + retrieved chunks (context) + user question.
5. The prompt is sent to the local Ollama LLM, which generates an answer constrained to the provided context.
6. The response is returned with the answer text plus a list of source documents/snippets used, so the user can verify or open the original file.

### 6.5 Access Control Enforcement

- Every document is tagged with allowed roles/departments at ingestion time.
- The retriever applies a metadata filter matching the requesting user's role/department **before** similarity search, so restricted documents never enter the LLM's context — enforcing access control at the retrieval layer, not just the UI layer.

## 7. Success Metrics

- **Retrieval quality:** top-k retrieval precision/recall on a curated test set of Q&A pairs built from sample university documents
- **Answer groundedness:** manual/rubric evaluation of whether generated answers are supported by cited sources (no hallucinated claims)
- **Latency:** end-to-end query response time (target: acceptable for interactive use on local hardware, e.g., a few seconds)
- **Time-to-find reduction:** comparison of average time to locate a document/answer vs. manual search, via user testing
- **Adoption during pilot/demo:** number of documents indexed, number of queries run, user satisfaction feedback

## 8. Assumptions & Constraints

- This is an academic Minor Project-I deliverable; scope, timeline, and resources are bounded by the semester and evaluation requirements.
- Document corpus for prototype/demo will be a representative subset (sample university documents) rather than the full institutional archive.
- Hardware for running Ollama locally must support the chosen model size (a smaller model such as `phi3` or a quantized `llama3.1:8b` is recommended if GPU resources are limited).
- LangChain + Ollama + Chroma is the proposed default stack; alternatives (e.g., FAISS instead of Chroma, LlamaIndex instead of LangChain) can be substituted without changing the overall RAG architecture.

## 9. Open Questions (to resolve with supervisor before implementation)

- What document formats must be supported (PDF, DOCX, scanned images/OCR, etc.)? OCR (e.g., via `unstructured` + Tesseract) would be an additional pipeline stage if scanned documents are in scope.
- Is authentication tied to existing university credentials/SSO, or a standalone login system?
- What is the expected document volume and concurrent user load for the prototype/demo — this determines whether Chroma (simple, file-based) suffices or a more scalable vector DB is warranted?
- Which Ollama model size is feasible given the hardware available to the team (GPU vs. CPU-only)?
- Should conversational follow-up (multi-turn memory) be included, or is single-turn Q&A sufficient for v1?

## 10. Milestones (suggested, aligned to Minor Project-I timeline)

1. Requirements finalization & literature/tool survey (RAG, LangChain, Ollama, vector DBs)
2. System design (architecture, data flow, module breakdown — as in Section 6)
3. Ingestion pipeline prototype: document loading, chunking, embedding, vector store indexing
4. Query pipeline prototype: retrieval + LangChain RAG chain + Ollama LLM integration, tested on sample documents
5. Backend API (FastAPI) + metadata DB + role-based access control
6. Frontend UI: search/Q&A interface, upload dashboard, category browsing, admin panel
7. Evaluation: build a test Q&A set, measure retrieval/answer quality and latency against Section 7 metrics
8. Final integration, testing, report, and demo

## 11. Risks

| Risk | Mitigation |
|---|---|
| Local LLM (via Ollama) gives lower-quality answers than cloud LLMs | Use strong retrieval (good chunking + reranking) so the LLM has high-quality context; choose the best model size hardware allows |
| Hardware limitations slow inference | Use smaller/quantized models; cache frequent queries; keep chunk/context size lean |
| Irrelevant retrieval results (poor chunking or embedding choice) | Tune chunk size/overlap; evaluate multiple embedding models; consider adding a reranking step |
| Access control bypass via retrieved context leakage | Enforce metadata-based filtering at the retriever level (Section 6.5), not just at the UI |
| Scope creep beyond Minor Project-I timeline | Keep v1 strictly to Section 4.1 scope; treat multi-turn chat, OCR, SSO as stretch goals |

---
*Derived from the project abstract submitted in the Department of Computer Science & Engineering, School of Computing, Abstract Submission Form (10214CS601 – Minor Project-I), and extended with a RAG-based technical architecture using Ollama, LangChain, and a vector database.*
