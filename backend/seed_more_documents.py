"""Seed additional real Vel Tech University documents (run once, after
seed_documents.py). Kept separate so re-running doesn't duplicate the
original seed set in the vector store.
"""
import os
import requests

BASE = "http://localhost:8000"
ADMIN_EMAIL = "admin_test@example.com"
ADMIN_PASSWORD = "test1234"

DOCS_DIR = os.path.join(os.path.dirname(__file__), "data", "samples", "downloaded")

SEED_FILES = [
    ("cse_newsletter_veltech.pdf", "Departments"),
    ("it_curriculum_veltech.pdf", "Academics"),
    ("btech_brochure_veltech.pdf", "Academics"),
    ("vtueee_2026_brochure_veltech.pdf", "Academics"),
    ("aqar_2023_24_veltech.pdf", "Research"),
]


def main():
    login = requests.post(f"{BASE}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    login.raise_for_status()
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    for filename, category in SEED_FILES:
        path = os.path.join(DOCS_DIR, filename)
        if not os.path.exists(path):
            print(f"SKIP (missing): {filename}")
            continue
        with open(path, "rb") as f:
            res = requests.post(
                f"{BASE}/documents/upload",
                headers=headers,
                files={"file": (filename, f)},
                data={"category": category},
                timeout=600,
            )
        if res.ok:
            data = res.json()
            print(f"OK   {filename} -> {data['chunks_indexed']} chunks ({category})")
        else:
            print(f"FAIL {filename}: {res.status_code} {res.text}")


if __name__ == "__main__":
    main()
