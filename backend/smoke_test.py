"""Quick end-to-end smoke test for the prototype API. Run after `uvicorn` is up:
    python smoke_test.py
"""
import requests

BASE = "http://localhost:8000"


def main():
    email = "admin_test@example.com"
    password = "test1234"

    requests.post(f"{BASE}/auth/signup", json={"email": email, "password": password, "role": "admin"})
    login = requests.post(f"{BASE}/auth/login", json={"email": email, "password": password})
    login.raise_for_status()
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    with open("data/samples/exam_schedule.txt", "rb") as f:
        upload = requests.post(
            f"{BASE}/documents/upload",
            headers=headers,
            files={"file": ("exam_schedule.txt", f, "text/plain")},
            data={"category": "Examinations"},
        )
    print("Upload:", upload.status_code, upload.json())

    query = requests.post(
        f"{BASE}/query",
        headers=headers,
        json={"question": "When does the semester exam start?"},
    )
    print("Query:", query.status_code, query.json())


if __name__ == "__main__":
    main()
