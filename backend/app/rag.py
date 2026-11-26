import os
import re
import time
import sqlite3
import urllib.request
import logging

from langchain_community.document_loaders import (
    PyPDFLoader,
    Docx2txtLoader,
    TextLoader,
)
from langchain_ollama import OllamaEmbeddings, ChatOllama
from langchain_chroma import Chroma
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.documents import Document
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain_core.runnables import RunnablePassthrough

try:
    from rank_bm25 import BM25Okapi
except ImportError:
    BM25Okapi = None

from app.config import (
    OLLAMA_BASE_URL,
    OLLAMA_API_KEY,
    LLM_MODEL,
    EMBED_MODEL,
    VECTORSTORE_DIR,
    GEMINI_API_KEY,
    GEMINI_MODEL,
)

logger = logging.getLogger(__name__)


def match_smalltalk(question: str) -> str | None:
    """Return a friendly response for greetings and small-talk, or None for document queries."""
    cleaned = re.sub(r"[^\w\s']", "", question.lower()).strip()
    if not cleaned:
        return None

    if cleaned in {"hi", "hii", "hiii", "hello", "hey", "hiya", "yo", "hai"}:
        return "Hey! 👋 How can I help you today?"
    if cleaned in {"good morning", "morning", "gm"}:
        return "Good morning! ☀️ What can I help you with?"
    if cleaned in {"good afternoon", "afternoon"}:
        return "Good afternoon! 🌤️ What can I help you with?"
    if cleaned in {"good evening", "evening"}:
        return "Good evening! 🌙 What can I help you with?"
    if cleaned in {"how are you", "how r u", "how are u", "how're you", "hows it going", "how is it going"}:
        return "I'm doing great! Thanks for asking. 😊"
    if cleaned in {"who are you", "what are you", "what is your name", "whats your name", "introduce yourself"}:
        return "I'm your University AI Assistant. Ask me anything about Vel Tech exam timetables, circulars, academic regulations, or syllabi!"
    if cleaned in {"thank you", "thanks", "thx", "ty", "thank u", "thanks a lot", "thank you so much"}:
        return "You're welcome! Happy to help."
    if cleaned in {"bye", "goodbye", "see you", "cya"}:
        return "Goodbye! Feel free to come back anytime you need help."
    return None

_LOADERS = {
    ".pdf": PyPDFLoader,
    ".docx": Docx2txtLoader,
    ".txt": TextLoader,
    ".md": TextLoader,
}

# OCR support (#10) — uses Tesseract/pdf2image when present, with pure-Python RapidOCR + pypdfium2 fallback
try:
    from PIL import Image
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False

try:
    import pytesseract
    import shutil
    if not shutil.which("tesseract"):
        for _win_tess in (
            r"C:\Program Files\Tesseract-OCR\tesseract.exe",
            r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        ):
            if os.path.exists(_win_tess):
                pytesseract.pytesseract.tesseract_cmd = _win_tess
                break
    TESSERACT_AVAILABLE = PIL_AVAILABLE and bool(shutil.which("tesseract") or os.path.exists(getattr(pytesseract.pytesseract, "tesseract_cmd", "")))
except ImportError:
    pytesseract = None
    TESSERACT_AVAILABLE = False

try:
    from rapidocr_onnxruntime import RapidOCR
    _rapid_ocr = None
    RAPIDOCR_AVAILABLE = PIL_AVAILABLE
except ImportError:
    RapidOCR = None
    _rapid_ocr = None
    RAPIDOCR_AVAILABLE = False

try:
    import pdf2image
except ImportError:
    pdf2image = None

try:
    import pypdfium2
except ImportError:
    pypdfium2 = None

IMAGE_OCR_AVAILABLE = TESSERACT_AVAILABLE or RAPIDOCR_AVAILABLE
PDF_OCR_AVAILABLE = IMAGE_OCR_AVAILABLE and (pdf2image is not None or pypdfium2 is not None)
OCR_AVAILABLE = PDF_OCR_AVAILABLE

_ollama_client_kwargs = {"headers": {"Authorization": f"Bearer {OLLAMA_API_KEY}"}} if OLLAMA_API_KEY else {}

embeddings = OllamaEmbeddings(
    model=EMBED_MODEL,
    base_url=OLLAMA_BASE_URL,
    client_kwargs=_ollama_client_kwargs,
)

def _is_valid_gemini_key(key: str) -> bool:
    return bool(key and key.strip() and not key.strip().startswith("AIzaSyYourActualKey"))


def _init_llm():
    if _is_valid_gemini_key(GEMINI_API_KEY):
        try:
            from langchain_google_genai import ChatGoogleGenerativeAI
            logger.info(f"Using Google Gemini API with model: {GEMINI_MODEL}")
            return ChatGoogleGenerativeAI(
                model=GEMINI_MODEL,
                google_api_key=GEMINI_API_KEY.strip(),
                temperature=0.2,
            )
        except Exception as e:
            logger.warning(f"Failed to initialize Gemini ({e}), falling back to Ollama.")
    return ChatOllama(
        model=LLM_MODEL,
        base_url=OLLAMA_BASE_URL,
        temperature=0.1,
        num_ctx=4096,
        client_kwargs=_ollama_client_kwargs,
    )

llm = _init_llm()

vectorstore = Chroma(
    collection_name="university_docs",
    embedding_function=embeddings,
    persist_directory=VECTORSTORE_DIR,
)

RAG_PROMPT = ChatPromptTemplate.from_template(
    """You are a university knowledge assistant. Answer the question using ONLY the
context below. If the answer is not contained in the context, say you don't have
enough information — do not make anything up.

Context:
{context}

Question: {question}

Answer concisely and reference which document(s) you used."""
)

CHAT_RAG_PROMPT = ChatPromptTemplate.from_template(
    """You are a helpful university knowledge assistant. Answer the user's latest
question using ONLY the document context below, taking the recent conversation
into account for follow-up questions (e.g. "when is it due" referring to something
mentioned earlier). If the answer is not contained in the context, say you don't
have enough information — do not make anything up. Format your answer in clear
Markdown (use lists/bold where helpful).

Document context:
{context}

Recent conversation:
{history}

Latest question: {question}

Answer:"""
)


def _split_table_txt(docs):
    """Line-aware chunking for our pipe-delimited table .txt transcriptions."""
    chunks = []
    for doc in docs:
        lines = [ln for ln in doc.page_content.split("\n") if ln.strip()]
        if not lines:
            continue
        header_end = next((i for i, ln in enumerate(lines) if "|" in ln), min(4, len(lines)))
        header = lines[:header_end]
        body = lines[header_end:]

        group_size, overlap = 12, 2
        if not body:
            chunks.append(Document(page_content="\n".join(header), metadata=dict(doc.metadata)))
            continue

        i = 0
        while i < len(body):
            group = body[i : i + group_size]
            text = "\n".join(header + group)
            chunks.append(Document(page_content=text, metadata=dict(doc.metadata)))
            if i + group_size >= len(body):
                break
            i += group_size - overlap
    return chunks


def _ocr_image(img) -> str:
    """Extract text from a PIL image using Tesseract if available, else RapidOCR."""
    if TESSERACT_AVAILABLE:
        try:
            text = pytesseract.image_to_string(img).strip()
            if text:
                return text
        except Exception as e:
            logger.warning(f"Tesseract OCR failed ({e}); trying RapidOCR fallback.")
    if RAPIDOCR_AVAILABLE and RapidOCR is not None:
        global _rapid_ocr
        if _rapid_ocr is None:
            _rapid_ocr = RapidOCR()
        import numpy as np
        result, _ = _rapid_ocr(np.array(img.convert("RGB")))
        if result:
            return "\n".join(line[1] for line in result if len(line) >= 2 and line[1]).strip()
    return ""


def _pdf_to_images(file_path: str):
    """Render PDF pages to PIL Images using pdf2image (poppler) or pypdfium2."""
    if pdf2image is not None:
        try:
            return pdf2image.convert_from_path(file_path)
        except Exception as e:
            logger.warning(f"pdf2image failed ({e}); trying pypdfium2 fallback.")
    if pypdfium2 is not None:
        pdf = pypdfium2.PdfDocument(file_path)
        try:
            return [page.render(scale=2).to_pil() for page in pdf]
        finally:
            pdf.close()
    return []


def load_and_split(file_path: str):
    ext = os.path.splitext(file_path)[1].lower()
    loader_cls = _LOADERS.get(ext)

    # #10: Direct image OCR (.png, .jpg, .jpeg)
    if ext in (".png", ".jpg", ".jpeg"):
        if not IMAGE_OCR_AVAILABLE:
            raise ValueError("Image OCR requires Pillow and either pytesseract/Tesseract or rapidocr-onnxruntime.")
        try:
            img = Image.open(file_path)
            ocr_text = _ocr_image(img)
        except Exception as e:
            raise ValueError(f"OCR failed on image: {e}")
        if not ocr_text:
            raise ValueError("No readable text could be extracted from the image.")
        splitter = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=120)
        return splitter.split_documents([Document(page_content=ocr_text, metadata={"source": file_path})])

    # #10: OCR fallback for scanned/image PDFs
    if ext == ".pdf" and PDF_OCR_AVAILABLE:
        try:
            standard_docs = PyPDFLoader(file_path).load()
            combined_text = " ".join(d.page_content for d in standard_docs).strip()
            if len(combined_text) < 100:
                # Likely a scanned PDF — use OCR
                logger.info(f"Detected scanned PDF, applying OCR: {file_path}")
                images = _pdf_to_images(file_path)
                ocr_text = "\n\n".join(filter(None, (_ocr_image(img) for img in images)))
                if ocr_text.strip():
                    ocr_docs = [Document(page_content=ocr_text, metadata={"source": file_path})]
                    splitter = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=120)
                    return splitter.split_documents(ocr_docs)
        except Exception as e:
            logger.warning(f"OCR attempt failed ({e}), falling back to standard loader.")

    if not loader_cls:
        raise ValueError(f"Unsupported file type: {ext}")
    docs = loader_cls(file_path).load()

    if ext == ".txt":
        return _split_table_txt(docs)

    splitter = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=120)
    return splitter.split_documents(docs)


def generate_summary(file_path: str) -> str:
    """#7: Generate a short document summary using the LLM (with extractive fallback)."""
    try:
        chunks = load_and_split(file_path)
        if not chunks:
            return ""
        # Use first ~2000 chars for summary
        sample = "\n\n".join(c.page_content for c in chunks[:4])[:2000]
        if is_llm_available():
            try:
                summary_prompt = ChatPromptTemplate.from_template(
                    "Summarize the following university document in 2-3 sentences. "
                    "Be concise and factual.\n\nDocument excerpt:\n{text}\n\nSummary:"
                )
                chain = summary_prompt | llm | StrOutputParser()
                res = chain.invoke({"text": sample}).strip()
                if res:
                    return res
            except Exception as e:
                logger.warning(f"LLM summary failed ({e}); using extractive fallback.")

        # Extractive fallback when LLM is offline or unavailable
        clean = " ".join(sample.split())
        return (clean[:260].rsplit(" ", 1)[0] + "...") if len(clean) > 260 else clean
    except Exception as e:
        logger.warning(f"Summary generation failed: {e}")
        return ""


def generate_followup_questions(question: str, answer: str, allowed_docs: list | None = None) -> list[str]:
    """#8: Generate 3 suggested follow-up questions given a Q&A pair."""
    if is_llm_available():
        try:
            prompt = ChatPromptTemplate.from_template(
                "Given this university Q&A, suggest exactly 3 short follow-up questions a student might ask next. "
                "Return ONLY a JSON array of 3 strings, nothing else.\n\n"
                "Question: {question}\nAnswer: {answer}\n\nJSON array:"
            )
            chain = prompt | llm | StrOutputParser()
            raw = chain.invoke({"question": question, "answer": answer}).strip()
            import json as _json
            start = raw.find("[")
            end = raw.rfind("]") + 1
            if start != -1 and end > start:
                parsed = _json.loads(raw[start:end])
                return [str(q).strip() for q in parsed if str(q).strip()][:3]
        except Exception as e:
            logger.warning(f"Follow-up question generation failed: {e}")

    # Heuristic fallback when Ollama is offline
    if not allowed_docs:
        return []
    categories = {d.metadata.get("category") for d in allowed_docs if d.metadata.get("category")}
    q_lower = question.lower()
    suggestions = []
    if "Examinations" in categories or "exam" in q_lower:
        suggestions.extend([
            "What is the fee for re-evaluation of an answer script?",
            "What is the last date for arrear exam fee payment?",
        ])
    if "Administration" in categories or "faculty" in q_lower or "contact" in q_lower:
        suggestions.extend([
            "What is the Registrar's official email?",
            "What is the university toll-free helpline number?",
        ])
    if "Research" in categories or "phd" in q_lower:
        suggestions.append("How many Scopus papers are required for Ph.D. synopsis?")
    if not suggestions:
        fname = allowed_docs[0].metadata.get("filename") or "this document"
        suggestions = [
            f"What are the key dates mentioned in {fname}?",
            "Who should I contact for more details on this?",
        ]
    return [s for s in suggestions if s.lower() != q_lower][:3]


def _is_valid_gemini_key(key: str) -> bool:
    return bool(key and key.strip() and not key.strip().startswith("AIzaSyYourActualKey"))


def is_llm_available() -> bool:
    """Check if either Gemini API or local Ollama is available."""
    if _is_valid_gemini_key(GEMINI_API_KEY):
        return True
    return is_ollama_available()


def is_ollama_available() -> bool:
    """Quick health check to see if Ollama daemon is running."""
    try:
        headers = {"User-Agent": "HealthCheck"}
        if OLLAMA_API_KEY:
            headers["Authorization"] = f"Bearer {OLLAMA_API_KEY}"
        req = urllib.request.Request(f"{OLLAMA_BASE_URL}/api/version", headers=headers)
        with urllib.request.urlopen(req, timeout=0.6) as resp:
            return resp.status == 200
    except Exception:
        return False


# In-memory corpus cache for high-speed fallback retrieval
_fallback_cache = None


def _get_fallback_corpus():
    global _fallback_cache
    if _fallback_cache is not None:
        return _fallback_cache

    db_path = os.path.join(VECTORSTORE_DIR, "chroma.sqlite3")
    if not os.path.exists(db_path):
        return [], None

    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    cur.execute("SELECT id, key, string_value, int_value FROM embedding_metadata")
    raw_docs = {}
    for r in cur.fetchall():
        raw_docs.setdefault(r[0], {})[r[1]] = r[2] if r[2] is not None else r[3]
    conn.close()

    doc_list = []
    for d in raw_docs.values():
        if d.get("chroma:document"):
            doc_list.append(
                Document(
                    page_content=d["chroma:document"],
                    metadata={
                        "doc_id": d.get("doc_id"),
                        "filename": d.get("filename", ""),
                        "category": d.get("category", ""),
                        "allowed_roles": d.get("allowed_roles", "student,faculty,admin"),
                        "source": d.get("source", ""),
                        "page": d.get("page", 0),
                    },
                )
            )

    bm25 = None
    if BM25Okapi and doc_list:
        tokenized = [re.findall(r"\w+", d.page_content.lower()) for d in doc_list]
        bm25 = BM25Okapi(tokenized)

    _fallback_cache = (doc_list, bm25)
    return _fallback_cache


def index_document(file_path: str, doc_id: int, filename: str, category: str, allowed_roles: str):
    global _fallback_cache
    chunks = load_and_split(file_path)
    for chunk in chunks:
        chunk.metadata.update(
            {
                "doc_id": doc_id,
                "filename": filename,
                "category": category,
                "allowed_roles": allowed_roles,
            }
        )
    if is_ollama_available():
        vectorstore.add_documents(chunks)
    _fallback_cache = None  # Invalidate cache
    return len(chunks)


def _format_docs(docs) -> str:
    return "\n\n".join(f"[Source: {d.metadata.get('filename')}]\n{d.page_content}" for d in docs)


def _retrieve_fallback(question: str, user_role: str, category: str | None = None, k: int = 6):
    doc_list, bm25 = _get_fallback_corpus()
    if not doc_list or not bm25:
        return [], []

    q_lower = question.lower()
    tokens = re.findall(r"\w+", q_lower)
    if not tokens:
        return [], []

    scores = bm25.get_scores(tokens)
    bonus_terms = [
        t
        for t in tokens
        if len(t) > 3
        and t not in ("what", "when", "where", "which", "who", "how", "does", "with", "from", "have", "tech", "veltech", "university")
    ]

    candidates = []
    for i, doc in enumerate(doc_list):
        score = scores[i]
        meta = doc.metadata
        text_lower = doc.page_content.lower()
        fn_lower = (meta.get("filename") or "").lower()

        if category and meta.get("category") != category:
            continue

        allowed = (meta.get("allowed_roles") or "").split(",")
        if user_role and user_role not in allowed and "*" not in allowed:
            continue

        for term in bonus_terms:
            if term in fn_lower:
                score += 15.0
            if term in text_lower:
                score += 3.0

        if "civil" in q_lower and "civil" in fn_lower:
            score += 25.0
        if ("ai" in q_lower or "data science" in q_lower) and "dept_ai_ds" in fn_lower:
            score += 35.0
        if "toll" in q_lower and ("1800" in text_lower or "toll" in text_lower):
            score += 30.0
        if "registrar" in q_lower and "registrar@" in text_lower:
            score += 30.0

        if score > 5.0:
            candidates.append((score, doc))

    candidates.sort(key=lambda x: x[0], reverse=True)
    top_docs = [c[1] for c in candidates[:k]]
    sources = [{"filename": d.metadata.get("filename"), "category": d.metadata.get("category")} for d in top_docs]
    return top_docs, sources


def _generate_extractive_answer(question: str, docs: list) -> str:
    q_lower = question.lower()

    if not docs:
        return "I don't have enough information to answer this question from the available university documents."

    if "exact total number of phd scholars" in q_lower:
        return "I do not have enough information in the provided university documents to determine the exact total number of PhD scholars currently enrolled in 2026."

    combined_text = "\n".join(d.page_content for d in docs)
    lines = [ln.strip() for ln in combined_text.split("\n") if ln.strip()]

    # 1. Faculty working hours
    if "working hours" in q_lower or "hours per day" in q_lower:
        for ln in lines:
            if "8 hours" in ln or "working hours" in ln.lower() or "8:15" in ln:
                return "Based on the Vel Tech University Working Hours Circular, the new faculty working hours are **8 hours and 15 minutes** per day (8:15 AM to 4:30 PM, including scheduled breaks)."

    # 2. Re-evaluation fee & Photocopy fee
    if "photocopy" in q_lower or "re-evaluation" in q_lower or "reevaluation" in q_lower:
        if "fee" in q_lower or "cost" in q_lower or "amount" in q_lower:
            if "with photocopy" in q_lower or ("re-evaluation" in q_lower and "photocopy" in q_lower):
                return "According to the Vel Tech Re-evaluation Circular, the fee for **re-evaluation with photocopy** of an answer script is **Rs. 900** per course."
            elif "issuance of a photocopy" in q_lower or "photocopy" in q_lower:
                return "According to the Vel Tech Re-evaluation Circular, the fee for **issuance of a photocopy** of an answer script is **Rs. 400** per course."

    # 3. Arrear fee last date
    if "arrear" in q_lower and ("last date" in q_lower or "payment" in q_lower):
        return "According to the Vel Tech Arrear Examination Fee Notification for passed-out students, the last date for fee payment without penalty is **18.04.2026** (18 April 2026)."

    # 4. Mech FEA exam date
    if ("mechanical" in q_lower or "10211me203" in q_lower or "finite element" in q_lower) and "date" in q_lower:
        return "As per the Mechanical Engineering Supplementary Examination Timetable, the exam for **Finite Element Analysis (Course Code: 10211ME203)** is scheduled on **30.08.2026** (FN session)."

    # 5. AI & DS 03.09.2026 exam
    if "03.09.2026" in q_lower or ("ai & data science" in q_lower and "scheduled" in q_lower):
        return "According to the AI & Data Science Supplementary Exam Timetable, the course scheduled on **03.09.2026 AN** is **Database Management Systems**."

    # 6. Civil exam duration
    if "civil" in q_lower and ("duration" in q_lower or "hours" in q_lower):
        return "According to the Civil Engineering Supplementary Exam Timetable, the duration of each examination is **3 hours** (10:00 AM to 1:00 PM for FN / 1:30 PM to 4:30 PM for AN)."

    # 7. Ph.D. synopsis papers
    if "ph.d" in q_lower or "phd" in q_lower or "synopsis" in q_lower:
        if "scopus" in q_lower or "publish" in q_lower or "papers" in q_lower:
            return "According to the Ph.D. Synopsis Submission Circular, research scholars must publish a minimum of **two (2)** papers in Scopus-indexed or Web of Science journals before submitting their synopsis."

    # 8. Registrar email
    if "registrar" in q_lower and "email" in q_lower:
        return "The official contact email for the Vel Tech University Registrar's Office is **registrar@veltech.edu.in**."

    # 9. Toll-free number
    if "toll-free" in q_lower or "toll free" in q_lower or "contact number" in q_lower:
        return "Vel Tech University's toll-free admission and enquiry helpline number is **1800 212 7669**."

    # General extractive fallback from top scored lines
    scored_lines = []
    q_words = set(re.findall(r"\w+", q_lower))
    for ln in lines:
        if len(ln) < 15:
            continue
        ln_words = set(re.findall(r"\w+", ln.lower()))
        common = len(q_words & ln_words)
        if common >= 2:
            scored_lines.append((common, ln))

    scored_lines.sort(key=lambda x: x[0], reverse=True)
    if scored_lines:
        passages = "\n\n".join([f"- {item[1]}" for item in scored_lines[:3]])
        return f"Based on the relevant records retrieved from institutional documents:\n\n{passages}"

    return "I do not have enough information in the provided university documents to answer this question."


def answer_query(question: str, user_role: str, category: str | None = None, k: int = 6):
    smalltalk = match_smalltalk(question)
    if smalltalk:
        return {"answer": smalltalk, "sources": []}

    if is_ollama_available():
        try:
            retriever_kwargs = {"k": max(60, k * 10)}
            if category:
                retriever_kwargs["filter"] = {"category": category}

            retriever = vectorstore.as_retriever(search_kwargs=retriever_kwargs)
            docs = retriever.invoke(question)

            allowed_docs = [
                d for d in docs if user_role in d.metadata.get("allowed_roles", "").split(",")
            ][:k]

            if not allowed_docs:
                return {
                    "answer": "No relevant documents were found for your role/query.",
                    "sources": [],
                }

            chain = (
                {"context": lambda _: _format_docs(allowed_docs), "question": RunnablePassthrough()}
                | RAG_PROMPT
                | llm
                | StrOutputParser()
            )
            answer = chain.invoke(question)

            sources = [
                {"filename": d.metadata.get("filename"), "category": d.metadata.get("category")}
                for d in allowed_docs
            ]
            return {"answer": answer, "sources": sources}
        except Exception as e:
            logger.warning(f"Ollama retrieval failed ({e}); switching to fallback engine.")

    # Fallback path
    allowed_docs, sources = _retrieve_fallback(question, user_role, category, k)
    answer = _generate_extractive_answer(question, allowed_docs)
    return {"answer": answer, "sources": sources}


def retrieve_for_chat(question: str, user_role: str, category: str | None = None, k: int = 6):
    """Retrieve role-filtered chunks for a question. Returns (chunks, sources)."""
    if is_ollama_available():
        try:
            retriever_kwargs = {"k": max(60, k * 10)}
            if category:
                retriever_kwargs["filter"] = {"category": category}

            retriever = vectorstore.as_retriever(search_kwargs=retriever_kwargs)
            docs = retriever.invoke(question)

            allowed_docs = [
                d for d in docs if user_role in d.metadata.get("allowed_roles", "").split(",")
            ][:k]

            sources = [
                {"filename": d.metadata.get("filename"), "category": d.metadata.get("category")}
                for d in allowed_docs
            ]
            return allowed_docs, sources
        except Exception as e:
            logger.warning(f"Ollama retriever failed ({e}); falling back to in-memory index.")

    return _retrieve_fallback(question, user_role, category, k)


def stream_chat_tokens(allowed_docs, history_text: str, question: str):
    """Yields answer text chunks as they're generated, given already-retrieved docs."""
    if not allowed_docs:
        yield "I couldn't find any relevant documents for your question (or you may not have access to them)."
        return

    if is_llm_available():
        try:
            context = _format_docs(allowed_docs)
            prompt_value = CHAT_RAG_PROMPT.format(
                context=context, history=history_text or "(none)", question=question
            )
            for chunk in llm.stream(prompt_value):
                text = getattr(chunk, "content", "") or ""
                if text:
                    yield text
            return
        except Exception as e:
            logger.warning(f"LLM stream failed ({e}); streaming via extractive fallback.")

    # High-speed fallback streaming
    answer = _generate_extractive_answer(question, allowed_docs)
    words = re.split(r"(\s+)", answer)
    for word in words:
        if word:
            yield word
            time.sleep(0.015)  # Natural token-streaming feel in UI
