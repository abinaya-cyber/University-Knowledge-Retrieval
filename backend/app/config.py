import os
from dotenv import load_dotenv

load_dotenv()

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_API_KEY = os.getenv("OLLAMA_API_KEY", "")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
LLM_MODEL = os.getenv("LLM_MODEL", "llama3.2:3b")
EMBED_MODEL = os.getenv("EMBED_MODEL", "nomic-embed-text")
VECTORSTORE_DIR = os.getenv("VECTORSTORE_DIR", "./data/vectorstore")
UPLOADS_DIR = os.getenv("UPLOADS_DIR", "./data/uploads")
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./data/app.db")
JWT_SECRET = os.getenv("JWT_SECRET", "prototype-dev-secret-change-me")

CATEGORIES = [
    "Academics",
    "Examinations",
    "Administration",
    "Research",
    "Departments",
    "Student Activities",
]
