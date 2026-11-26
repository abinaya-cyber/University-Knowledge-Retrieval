"""Re-index the tabular .txt documents (exam timetables, circulars) with the
improved line-aware chunker. Old chunks for these files are removed from
Chroma first, then each file is re-uploaded via the API so it goes through
the new splitter.
"""
import os
import requests

BASE = "http://localhost:8000"
ADMIN_EMAIL = "admin_test@example.com"
ADMIN_PASSWORD = "test1234"

DOCS_DIR = os.path.join(os.path.dirname(__file__), "data", "samples", "downloaded")

TXT_FILES = [
    ("dept_cse_veltech.txt", "Examinations"),
    ("dept_ai_ds_veltech.txt", "Examinations"),
    ("reevaluation_circular_veltech.txt", "Examinations"),
    ("working_hours_circular_veltech.txt", "Administration"),
    ("phd_synopsis_circular_veltech.txt", "Research"),
    ("dept_aeronautical_exam_veltech.txt", "Examinations"),
    ("dept_aiml_exam_veltech.txt", "Examinations"),
    ("dept_biomedical_exam_veltech.txt", "Examinations"),
    ("dept_biotech_exam_veltech.txt", "Examinations"),
    ("dept_civil_exam_veltech.txt", "Examinations"),
    ("dept_csdesign_exam_veltech.txt", "Examinations"),
    ("dept_cse_aiml_exam_veltech.txt", "Examinations"),
    ("dept_cse_cybersecurity_exam_veltech.txt", "Examinations"),
    ("dept_cse_datascience_exam_veltech.txt", "Examinations"),
    ("dept_ece_exam_veltech.txt", "Examinations"),
    ("dept_eee_exam_veltech.txt", "Examinations"),
    ("dept_it_exam_veltech.txt", "Examinations"),
    ("dept_mech_exam_veltech.txt", "Examinations"),
    ("arrear_passout_fee_circular_veltech.txt", "Examinations"),
]


def main():
    login = requests.post(f"{BASE}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    login.raise_for_status()
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    ok, fail = 0, 0
    for filename, category in TXT_FILES:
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
                timeout=120,
            )
        if res.ok:
            data = res.json()
            print(f"OK   {filename} -> {data['chunks_indexed']} chunks ({category})")
            ok += 1
        else:
            print(f"FAIL {filename}: {res.status_code} {res.text}")
            fail += 1

    print(f"\n{ok} succeeded, {fail} failed")


if __name__ == "__main__":
    main()
