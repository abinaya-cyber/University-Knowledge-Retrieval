"""Batch ingest local Vel Tech college documents into the existing RAG vector store and SQLite DB.

Uses the exact same parsing, chunking, embedding, and storage pipeline as `app/rag.py`.

Usage:
    python scripts/ingest_local_docs.py [folder_path] [--category Academics] [--roles student,faculty,admin] [--dry-run] [--with-summary]
"""
import argparse
import os
import shutil
import sys
import uuid

# Ensure `backend/` is on sys.path and CWD so relative paths in app/config.py (./data/...) resolve properly
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PROJECT_ROOT = os.path.abspath(os.path.join(BACKEND_DIR, ".."))
DEFAULT_DOCS_DIR = os.path.join(PROJECT_ROOT, "data", "college_docs")

if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)
os.chdir(BACKEND_DIR)

from app.config import CATEGORIES, UPLOADS_DIR  # noqa: E402
from app.db import init_db, SessionLocal, Document  # noqa: E402
from app.rag import index_document, generate_summary, is_ollama_available  # noqa: E402

SUPPORTED_EXTS = {".pdf", ".docx", ".txt", ".md"}


def infer_category(file_path: str, base_dir: str, default_category: str) -> str:
    """If a file is inside a subfolder matching a valid category name, use it; otherwise use default."""
    rel = os.path.relpath(file_path, base_dir)
    parts = rel.split(os.sep)
    if len(parts) > 1:
        top_folder = parts[0].strip().lower()
        for cat in CATEGORIES:
            if cat.lower() == top_folder:
                return cat
    return default_category


def main():
    parser = argparse.ArgumentParser(
        description="Batch ingest local college documents into the University Chatbot RAG store."
    )
    parser.add_argument(
        "folder",
        nargs="?",
        default=DEFAULT_DOCS_DIR,
        help=f"Folder to scan recursively (default: {DEFAULT_DOCS_DIR})",
    )
    parser.add_argument(
        "--category",
        default="Academics",
        choices=CATEGORIES,
        help="Default category when not inferred from subfolder name (default: Academics)",
    )
    parser.add_argument(
        "--roles",
        default="student,faculty,admin",
        help="Comma-separated allowed_roles metadata (default: student,faculty,admin)",
    )
    parser.add_argument(
        "--uploaded-by",
        default="batch_ingest@veltech.edu.in",
        help="Value for uploaded_by column in app.db",
    )
    parser.add_argument(
        "--with-summary",
        action="store_true",
        help="Also generate LLM/extractive document summary for each file (slower for large batches)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="List files that would be ingested or skipped without modifying DB or vector store",
    )
    args = parser.parse_args()

    target_dir = os.path.abspath(args.folder)
    if not os.path.isdir(target_dir):
        print(f"[ERROR] Folder does not exist: {target_dir}")
        sys.exit(1)

    init_db()
    os.makedirs(UPLOADS_DIR, exist_ok=True)

    if not args.dry_run and not is_ollama_available():
        print("[WARN] Ollama is not reachable at the configured URL. Chunks will NOT be embedded into Chroma!")
        print("       Start Ollama first (or run start_chatbot.ps1) so nomic-embed-text embeddings are generated.")
        sys.exit(1)

    # Collect supported files recursively
    found_files = []
    for root, _, files in os.walk(target_dir):
        for fname in sorted(files):
            ext = os.path.splitext(fname)[1].lower()
            if ext in SUPPORTED_EXTS:
                found_files.append(os.path.join(root, fname))

    if not found_files:
        print(f"[INFO] No supported files ({', '.join(sorted(SUPPORTED_EXTS))}) found in: {target_dir}")
        return

    db = SessionLocal()
    try:
        existing_filenames = {row[0].lower() for row in db.query(Document.filename).all()}

        ingested = 0
        skipped = 0
        failed = 0

        print(f"[INFO] Scanning: {target_dir} ({len(found_files)} supported file(s) found)")

        for src_path in found_files:
            filename = os.path.basename(src_path)
            if filename.lower() in existing_filenames:
                print(f"[SKIP] Already ingested: {filename}")
                skipped += 1
                continue

            category = infer_category(src_path, target_dir, args.category)
            if args.dry_run:
                print(f"[DRY-RUN] Would ingest: {filename} (category={category}, roles={args.roles})")
                ingested += 1
                continue

            ext = os.path.splitext(filename)[1].lower()
            stored_name = f"{uuid.uuid4().hex}{ext}"
            stored_path = os.path.join(UPLOADS_DIR, stored_name)

            try:
                shutil.copy2(src_path, stored_path)

                doc = Document(
                    filename=filename,
                    stored_path=stored_path,
                    category=category,
                    uploaded_by=args.uploaded_by,
                    allowed_roles=args.roles,
                )
                db.add(doc)
                db.commit()
                db.refresh(doc)

                chunk_count = index_document(
                    stored_path, doc.id, doc.filename, category, args.roles
                )

                if args.with_summary:
                    summary = generate_summary(stored_path)
                    if summary:
                        doc.summary = summary
                        db.commit()

                existing_filenames.add(filename.lower())
                ingested += 1
                print(f"[OK]   {filename} -> {chunk_count} chunks (category={category}, doc_id={doc.id})")
            except Exception as exc:
                db.rollback()
                if os.path.exists(stored_path):
                    os.remove(stored_path)
                failed += 1
                print(f"[FAIL] {filename}: {exc}")

        print(f"\nDone: {ingested} ingested, {skipped} skipped (duplicate), {failed} failed.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
