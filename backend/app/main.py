import json
import os
import shutil
import uuid

from fastapi import FastAPI, Depends, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.config import CATEGORIES, UPLOADS_DIR
from app.db import init_db, get_db, User, Document, Conversation, Message, MessageFeedback
from app.auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    require_role,
)
from app.rag import index_document, answer_query, retrieve_for_chat, stream_chat_tokens, generate_summary, generate_followup_questions, match_smalltalk

app = FastAPI(title="University Knowledge Retrieval System (Prototype)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs(UPLOADS_DIR, exist_ok=True)


@app.on_event("startup")
def on_startup():
    init_db()


# ---------- Auth ----------

class SignupRequest(BaseModel):
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


@app.post("/auth/signup")
def signup(req: SignupRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(400, "Email already registered")
    # #15: Security fix — ignore submitted role, always create as student
    user = User(email=req.email, hashed_password=hash_password(req.password), role="student")
    db.add(user)
    db.commit()
    return {"message": "signup successful"}


@app.post("/auth/login")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(401, "Invalid credentials")
    token = create_access_token(user.email, user.role)
    return {"access_token": token, "token_type": "bearer", "role": user.role}


# ---------- Documents ----------

@app.get("/categories")
def get_categories():
    return CATEGORIES


@app.post("/documents/upload")
def upload_document(
    file: UploadFile = File(...),
    category: str = Form(...),
    allowed_roles: str = Form("student,faculty,admin"),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("faculty", "admin")),
):
    if category not in CATEGORIES:
        raise HTTPException(400, f"category must be one of {CATEGORIES}")

    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in (".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg"):
        raise HTTPException(400, "Only .pdf, .docx, .txt, .png, .jpg, .jpeg are supported")

    stored_name = f"{uuid.uuid4().hex}{ext}"
    stored_path = os.path.join(UPLOADS_DIR, stored_name)
    with open(stored_path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    doc = Document(
        filename=file.filename,
        stored_path=stored_path,
        category=category,
        uploaded_by=user.email,
        allowed_roles=allowed_roles,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    try:
        chunk_count = index_document(stored_path, doc.id, doc.filename, category, allowed_roles)
    except ValueError as e:
        db.delete(doc)
        db.commit()
        if os.path.exists(stored_path):
            os.remove(stored_path)
        raise HTTPException(400, str(e))

    # #7: Generate auto-summary in background (non-blocking best-effort)
    try:
        summary = generate_summary(stored_path)
        if summary:
            doc.summary = summary
            db.commit()
    except Exception:
        pass

    return {"id": doc.id, "filename": doc.filename, "chunks_indexed": chunk_count, "summary": doc.summary}


@app.get("/documents")
def list_documents(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    docs = db.query(Document).all()
    return [
        {
            "id": d.id,
            "filename": d.filename,
            "category": d.category,
            "uploaded_by": d.uploaded_by,
            "summary": d.summary,
            "uploaded_at": d.uploaded_at,
        }
        for d in docs
        if user.role in d.allowed_roles.split(",")
    ]


@app.get("/documents/{doc_id}/download")
def download_document(
    doc_id: int,
    inline: bool = False,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc or user.role not in doc.allowed_roles.split(","):
        raise HTTPException(404, "Document not found")
    if not os.path.exists(doc.stored_path):
        raise HTTPException(404, "Stored file not found on disk")
    disposition = "inline" if inline else "attachment"
    return FileResponse(
        path=doc.stored_path,
        filename=doc.filename,
        headers={"Content-Disposition": f'{disposition}; filename="{doc.filename}"'},
    )


# ---------- Document Delete (#2) ----------

@app.delete("/documents/{doc_id}")
def delete_document(
    doc_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("faculty", "admin")),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")
    # Remove from vector store
    try:
        vectorstore = __import__("app.rag", fromlist=["vectorstore"]).vectorstore
        vectorstore.delete(where={"doc_id": doc_id})
    except Exception:
        pass
    db.delete(doc)
    db.commit()
    return {"message": "deleted"}


# ---------- Feedback (#9) ----------

class FeedbackRequest(BaseModel):
    message_id: int
    rating: int  # 1 or -1


@app.post("/feedback")
def submit_feedback(req: FeedbackRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if req.rating not in (1, -1):
        raise HTTPException(400, "Rating must be 1 or -1")
    msg = db.query(Message).filter(Message.id == req.message_id).first()
    if not msg:
        raise HTTPException(404, "Message not found")
    convo = db.query(Conversation).filter(Conversation.id == msg.conversation_id).first()
    if not convo or convo.user_email != user.email:
        raise HTTPException(404, "Message not found")

    existing = db.query(MessageFeedback).filter(
        MessageFeedback.message_id == req.message_id,
        MessageFeedback.user_email == user.email
    ).first()
    if existing:
        existing.rating = req.rating
    else:
        fb = MessageFeedback(message_id=req.message_id, user_email=user.email, rating=req.rating)
        db.add(fb)
    db.commit()
    return {"message": "feedback recorded", "rating": req.rating}


# ---------- Query ----------

class QueryRequest(BaseModel):
    question: str
    category: str | None = None


@app.post("/query")
def query(req: QueryRequest, user: User = Depends(get_current_user)):
    result = answer_query(req.question, user_role=user.role, category=req.category)
    return result


# ---------- Conversations (chat) ----------

@app.get("/conversations")
def list_conversations(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    convos = (
        db.query(Conversation)
        .filter(Conversation.user_email == user.email)
        .order_by(Conversation.updated_at.desc())
        .all()
    )
    return [
        {"id": c.id, "title": c.title, "updated_at": c.updated_at, "created_at": c.created_at}
        for c in convos
    ]


@app.post("/conversations")
def create_conversation(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    convo = Conversation(user_email=user.email, title="New chat")
    db.add(convo)
    db.commit()
    db.refresh(convo)
    return {"id": convo.id, "title": convo.title}


def _get_owned_conversation(db: Session, convo_id: int, user: User) -> Conversation:
    convo = db.query(Conversation).filter(Conversation.id == convo_id).first()
    if not convo or convo.user_email != user.email:
        raise HTTPException(404, "Conversation not found")
    return convo


@app.get("/conversations/{convo_id}")
def get_conversation(convo_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    convo = _get_owned_conversation(db, convo_id, user)
    msg_ids = [m.id for m in convo.messages]
    fb_map = {}
    if msg_ids:
        feedbacks = (
            db.query(MessageFeedback)
            .filter(MessageFeedback.message_id.in_(msg_ids), MessageFeedback.user_email == user.email)
            .all()
        )
        fb_map = {f.message_id: f.rating for f in feedbacks}
    return {
        "id": convo.id,
        "title": convo.title,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "sources": json.loads(m.sources_json) if m.sources_json else [],
                "feedback": fb_map.get(m.id),
                "created_at": m.created_at,
            }
            for m in convo.messages
        ],
    }


@app.delete("/conversations/{convo_id}")
def delete_conversation(convo_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    convo = _get_owned_conversation(db, convo_id, user)
    db.delete(convo)
    db.commit()
    return {"message": "deleted"}


class ChatMessageRequest(BaseModel):
    content: str
    category: str | None = None


HISTORY_TURNS = 6  # last N messages to include as conversational context


@app.post("/conversations/{convo_id}/messages")
def send_message(
    convo_id: int,
    req: ChatMessageRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    convo = _get_owned_conversation(db, convo_id, user)

    user_msg = Message(conversation_id=convo.id, role="user", content=req.content)
    db.add(user_msg)

    if convo.title == "New chat":
        convo.title = req.content[:60]

    db.commit()

    history_msgs = convo.messages[-(HISTORY_TURNS + 1):-1]
    history_text = "\n".join(f"{m.role}: {m.content}" for m in history_msgs)

    smalltalk_reply = match_smalltalk(req.content)
    if smalltalk_reply:
        allowed_docs, sources = [], []
    else:
        allowed_docs, sources = retrieve_for_chat(req.content, user_role=user.role, category=req.category)

    def event_stream():
        full_answer = ""
        if smalltalk_reply:
            import time
            for part in smalltalk_reply.split(" "):
                tok = part + " "
                full_answer += tok
                yield f"data: {json.dumps({'token': tok})}\n\n"
                time.sleep(0.02)
            full_answer = full_answer.strip()
        else:
            for token in stream_chat_tokens(allowed_docs, history_text, req.content):
                full_answer += token
                yield f"data: {json.dumps({'token': token})}\n\n"

        assistant_msg = Message(
            conversation_id=convo.id,
            role="assistant",
            content=full_answer,
            sources_json=json.dumps(sources),
        )
        db.add(assistant_msg)
        db.commit()

        # #8: Generate suggested follow-up questions
        followups = [] if smalltalk_reply else generate_followup_questions(req.content, full_answer, allowed_docs)

        yield f"data: {json.dumps({'done': True, 'sources': sources, 'title': convo.title, 'message_id': assistant_msg.id, 'followups': followups})}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.get("/health")
def health():
    return {"status": "ok"}


# ---------- Admin User Management & Analytics ----------

class UpdateRoleRequest(BaseModel):
    role: str


@app.get("/admin/users")
def list_users(db: Session = Depends(get_db), user: User = Depends(require_role("admin"))):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "role": u.role,
            "created_at": u.created_at,
        }
        for u in users
    ]


@app.patch("/admin/users/{user_id}/role")
def update_user_role(
    user_id: int,
    req: UpdateRoleRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("admin")),
):
    if req.role not in ("student", "faculty", "admin"):
        raise HTTPException(400, "Role must be student, faculty, or admin")
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(404, "User not found")
    if target.email == user.email and req.role != "admin":
        raise HTTPException(400, "You cannot remove your own admin role")
    target.role = req.role
    db.commit()
    return {"id": target.id, "email": target.email, "role": target.role}


@app.get("/analytics")
def get_analytics(db: Session = Depends(get_db), user: User = Depends(require_role("faculty", "admin"))):
    total_conversations = db.query(Conversation).count()
    total_messages = db.query(Message).count()
    helpful_count = db.query(MessageFeedback).filter(MessageFeedback.rating == 1).count()
    not_helpful_count = db.query(MessageFeedback).filter(MessageFeedback.rating == -1).count()
    total_users = db.query(User).count()
    return {
        "total_conversations": total_conversations,
        "total_messages": total_messages,
        "helpful_count": helpful_count,
        "not_helpful_count": not_helpful_count,
        "total_users": total_users,
    }
