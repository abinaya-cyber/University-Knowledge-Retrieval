"""Seed the system with real downloaded Vel Tech University documents.
Run after the backend is up: python seed_documents.py
"""
import os
import requests

BASE = "http://localhost:8000"
ADMIN_EMAIL = "admin_test@example.com"
ADMIN_PASSWORD = "test1234"

DOCS_DIR = os.path.join(os.path.dirname(__file__), "data", "samples", "downloaded")

# (filename, category)
SEED_FILES = [
    ("exam_timetable_veltech.pdf", "Examinations"),
    ("dept_cse_veltech.txt", "Examinations"),
    ("dept_ai_ds_veltech.txt", "Examinations"),
    ("reevaluation_circular_veltech.txt", "Examinations"),
    ("working_hours_circular_veltech.txt", "Administration"),
    ("phd_synopsis_circular_veltech.txt", "Research"),
]


def main():
    requests.post(
        f"{BASE}/auth/signup",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD, "role": "admin"},
    )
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
            )
        if res.ok:
            data = res.json()
            print(f"OK   {filename} -> {data['chunks_indexed']} chunks ({category})")
        else:
            print(f"FAIL {filename}: {res.status_code} {res.text}")


if __name__ == "__main__":
    main()
