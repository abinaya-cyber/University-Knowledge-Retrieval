"""Seed the third and final batch of real Vel Tech University documents,
expanding the knowledge base to 50 total indexed documents across all
categories. Run after seed_documents.py and seed_more_documents.py.
"""
import os
import requests

BASE = "http://localhost:8000"
ADMIN_EMAIL = "admin_test@example.com"
ADMIN_PASSWORD = "test1234"

DOCS_DIR = os.path.join(os.path.dirname(__file__), "data", "samples", "downloaded")

SEED_FILES = [
    # Department supplementary exam timetables (Aug 2026) — Examinations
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
    # Academic curricula / syllabi / brochures — Academics
    ("civil_syllabus_veltech.pdf", "Academics"),
    ("ece_full_syllabus_veltech.pdf", "Academics"),
    ("aiml_curriculum_2022_veltech.pdf", "Academics"),
    ("mba_brochure_veltech.pdf", "Academics"),
    # Department publications / newsletters — Departments
    ("cse_publications_veltech.pdf", "Departments"),
    ("dcc_newsletter_jan2025_veltech.pdf", "Departments"),
    ("president_newsletter_nl60_veltech.pdf", "Departments"),
    ("nba_dcp_ece_veltech.pdf", "Departments"),
    # Research / accreditation / symposiums — Research
    ("naac_ssr_veltech.pdf", "Research"),
    ("risai_ai_brochure_veltech.pdf", "Research"),
    # Administrative forms, circulars, compliance — Administration
    ("aicte_loa_2018_19_veltech.pdf", "Administration"),
    ("aicte_mandatory_disclosure_veltech.pdf", "Administration"),
    ("aicte_eoa_2025_26_veltech.pdf", "Administration"),
    ("attestation_application_veltech.pdf", "Administration"),
    ("challenge_evaluation_form_veltech.pdf", "Administration"),
    ("clique_guidelines_veltech.pdf", "Administration"),
    ("correction_application_veltech.pdf", "Administration"),
    ("duplicate_certificate_application_veltech.pdf", "Administration"),
    ("duplicate_certificate_request_veltech.pdf", "Administration"),
    ("e_sanad_veltech.pdf", "Administration"),
    ("library_terms_conditions_veltech.pdf", "Administration"),
    ("student_id_card_request_veltech.pdf", "Administration"),
    ("transcript_request_veltech.pdf", "Administration"),
    ("transcripts_application_veltech.pdf", "Administration"),
    ("world_education_service_veltech.pdf", "Administration"),
]


def main():
    login = requests.post(f"{BASE}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    login.raise_for_status()
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    ok, fail = 0, 0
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
            ok += 1
        else:
            print(f"FAIL {filename}: {res.status_code} {res.text}")
            fail += 1

    print(f"\n{ok} succeeded, {fail} failed")


if __name__ == "__main__":
    main()
