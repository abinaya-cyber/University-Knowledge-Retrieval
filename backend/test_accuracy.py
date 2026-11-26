"""Accuracy test: asks the RAG chatbot a set of questions with known
ground-truth answers (verified against the actual source documents), and
reports whether each answer contains the expected facts.
"""
import requests

BASE = "http://localhost:8000"
ADMIN_EMAIL = "admin_test@example.com"
ADMIN_PASSWORD = "test1234"

# Each case: question, list of substrings that MUST appear (case-insensitive)
# for the answer to be considered correct, and which source doc it should cite.
CASES = [
    {
        "question": "What are the new faculty working hours per day at Vel Tech?",
        "expect_any": ["8 hours and 15 minutes", "8 hours 15 minutes", "8h 15m", "8:15"],
        "expected_source": "working_hours_circular_veltech.txt",
    },
    {
        "question": "What is the fee for re-evaluation with photocopy of an answer script?",
        "expect_any": ["900", "rs. 900", "rs 900"],
        "expected_source": "reevaluation_circular_veltech.txt",
    },
    {
        "question": "What is the fee for issuance of a photocopy of an answer script?",
        "expect_any": ["400", "rs. 400", "rs 400"],
        "expected_source": "reevaluation_circular_veltech.txt",
    },
    {
        "question": "When is the last date for arrear examination fee payment for passed-out students (May/June 2026 session)?",
        "expect_any": ["18.04.2026", "18 april 2026", "april 18, 2026"],
        "expected_source": "arrear_passout_fee_circular_veltech.txt",
    },
    {
        "question": "On what date is the Mechanical Engineering supplementary exam for Finite Element Analysis (course code 10211ME203)?",
        "expect_any": ["30.08.2026", "30 august 2026", "august 30, 2026"],
        "expected_source": "dept_mech_exam_veltech.txt",
    },
    {
        "question": "What course is scheduled on 03.09.2026 AN for the AI & Data Science supplementary exam timetable?",
        "expect_any": ["database management systems"],
        "expected_source": "dept_ai_ds_veltech.txt",
    },
    {
        "question": "What is the duration of each exam in the Civil Engineering supplementary exam timetable?",
        "expect_any": ["3 hrs", "3 hours", "three hours"],
        "expected_source": "dept_civil_exam_veltech.txt",
    },
    {
        "question": "How many papers must Ph.D. scholars normally publish in Scopus indexed journals before submitting their synopsis, according to the circular (before the Law/English exemption)?",
        "expect_any": ["two", "2 "],
        "expected_source": "phd_synopsis_circular_veltech.txt",
    },
    {
        "question": "What email address should be used to contact the Vel Tech registrar's office?",
        "expect_any": ["registrar@veltech.edu.in"],
        "expected_source": None,  # appears in multiple real docs; fact correctness matters, not which one cited
    },
    {
        "question": "What is Vel Tech University's toll-free number?",
        "expect_any": ["1800 212 7669", "1800-212-7669"],
        "expected_source": None,
    },
    # Adversarial: a question with NO answer in the corpus — the bot should
    # say it doesn't know, not hallucinate.
    {
        "question": "What is the exact total number of PhD scholars currently enrolled at Vel Tech University in 2026?",
        "expect_any": ["don't have", "do not have", "not contain", "no relevant", "not available", "cannot find", "unable to find", "not specified", "not mentioned"],
        "expected_source": None,
        "is_negative_case": True,
    },
]


def main():
    login = requests.post(f"{BASE}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    login.raise_for_status()
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    convo = requests.post(f"{BASE}/conversations", headers=headers).json()
    convo_id = convo["id"]

    results = []
    for case in CASES:
        res = requests.post(
            f"{BASE}/conversations/{convo_id}/messages",
            headers=headers,
            json={"content": case["question"]},
            stream=True,
            timeout=120,
        )
        answer_text = ""
        sources = []
        for line in res.iter_lines(decode_unicode=True):
            if not line or not line.startswith("data:"):
                continue
            import json as _json
            payload = _json.loads(line[5:].strip())
            if "token" in payload:
                answer_text += payload["token"]
            elif payload.get("done"):
                sources = [s["filename"] for s in payload.get("sources", [])]

        answer_lower = answer_text.lower()
        fact_hit = any(s.lower() in answer_lower for s in case["expect_any"])
        source_hit = (
            case["expected_source"] is None
            or case["expected_source"] in sources
        )
        correct = fact_hit and source_hit

        results.append(
            {
                "question": case["question"],
                "answer": answer_text,
                "sources": sources,
                "fact_hit": fact_hit,
                "source_hit": source_hit,
                "correct": correct,
                "is_negative_case": case.get("is_negative_case", False),
            }
        )

        status = "PASS" if correct else "FAIL"
        print(f"\n[{status}] {case['question']}")
        print(f"  Answer: {answer_text[:200]}{'...' if len(answer_text) > 200 else ''}")
        print(f"  Sources: {sources}")
        if not correct:
            print(f"  -> fact_hit={fact_hit} source_hit={source_hit} (expected source: {case['expected_source']})")

    passed = sum(1 for r in results if r["correct"])
    total = len(results)
    print(f"\n{'=' * 50}")
    print(f"SCORE: {passed}/{total} ({100 * passed / total:.0f}%)")


if __name__ == "__main__":
    main()
