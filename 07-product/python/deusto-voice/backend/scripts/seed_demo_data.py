"""Populates a fresh Deusto Voice deployment with realistic, synthetic
community activity — by calling the real REST API, not by writing to the
database directly. That means every submission actually goes through the
AI engine (categorisation, sentiment, urgency, theme extraction, PII
redaction, moderation), agreements are real toggles between distinct
anonymous sessions, and admin responses go through the same draft/edit/send
flow a real admin would use. This is the fastest way to see every feature
described in the README "Demo user journey" actually working.

Usage:
    BASE_URL=http://localhost:4000 python scripts/seed_demo_data.py
    (defaults to http://localhost:4000; run it from the host, or
    `docker compose exec backend python scripts/seed_demo_data.py` to run
    it inside the backend container against itself.)

Safe to re-run: it just adds another batch of anonymous sessions and
submissions on top of whatever's already there — nothing is de-duplicated
or deleted. For a clean slate, recreate the `db` volume instead.
"""
import os
import sys
import time
from datetime import datetime, timedelta, timezone

import httpx

BASE_URL = os.environ.get("BASE_URL") or os.environ.get("SEED_BASE_URL") or "http://localhost:4000"
ADMIN_EMAIL = os.environ.get("ADMIN_DEFAULT_EMAIL", "admin@deusto.es")
ADMIN_PASSWORD = os.environ.get("ADMIN_DEFAULT_PASSWORD", "ChangeMe123!")


class ApiClient:
    """Thin wrapper around httpx.Client — cookies (session/admin) persist
    automatically across calls, one jar per persona."""

    def __init__(self, label: str):
        self.label = label
        self.client = httpx.Client(base_url=BASE_URL, timeout=30.0)

    def _check(self, res: httpx.Response, method: str, path: str):
        if res.status_code >= 400:
            try:
                data = res.json()
                msg = data.get("message") or data.get("error") or f"HTTP {res.status_code}"
            except Exception:
                msg = f"HTTP {res.status_code}"
            raise RuntimeError(f"[{self.label}] {method} {path} -> {res.status_code} {msg}")

    def get(self, path: str):
        res = self.client.get(f"/api{path}")
        self._check(res, "GET", path)
        return res.json()

    def post(self, path: str, body: dict | None = None):
        res = self.client.post(f"/api{path}", json=body or {})
        self._check(res, "POST", path)
        return res.json()

    def patch(self, path: str, body: dict | None = None):
        res = self.client.patch(f"/api{path}", json=body or {})
        self._check(res, "PATCH", path)
        return res.json()


def wait_for_backend(retries: int = 30, delay: float = 2.0) -> None:
    for attempt in range(retries):
        try:
            res = httpx.get(f"{BASE_URL}/health", timeout=5.0)
            if res.status_code == 200:
                health = res.json()
                print(f"✓ backend is up (AI mode: {health['ai_mode']}, Google SSO: {'enabled' if health['google_login'] else 'disabled'})")
                return
        except Exception:
            pass
        print(f"… waiting for backend at {BASE_URL} ({attempt + 1}/{retries})")
        time.sleep(delay)
    raise RuntimeError(f"Backend at {BASE_URL} never became healthy")


# --- persona definitions -----------------------------------------------------
# role_group + lang_pref only — matching the anonymity-by-architecture model.
# The "persona" label below is a seed-script convenience for readable console
# output; it is never sent to the API or stored anywhere.

PERSONAS = [
    {"label": "Persona A — student, ES", "role_group": "student", "lang_pref": "es"},
    {"label": "Persona B — student, ES", "role_group": "student", "lang_pref": "es"},
    {"label": "Persona C — staff, ES", "role_group": "staff", "lang_pref": "es"},
    {"label": "Persona D — faculty, EN", "role_group": "faculty", "lang_pref": "en"},
    {"label": "Persona E — researcher, ES", "role_group": "researcher", "lang_pref": "es"},
    {"label": "Persona F — student, ES (spam demo)", "role_group": "student", "lang_pref": "es"},
]

# Submissions per persona. Deliberately varied across all six categories,
# languages, sentiment, and urgency so the AI engine's categorisation,
# sentiment scoring, urgency detection, theme extraction, and moderation
# pre-screen all have something real to show.
SUBMISSIONS_BY_PERSONA = {
    "Persona A — student, ES": [
        {
            "category": "digital",
            "raw_text": "El wifi del edificio 4 lleva meses roto y es imposible estudiar allí. Es urgente porque afecta a la conexión durante los exámenes online.",
            "context_text": "Ocurre especialmente en la segunda planta, junto a la biblioteca.",
        },
        {
            "category": "services",
            "raw_text": "La cafetería cierra demasiado pronto los viernes y muchos nos quedamos sin comer entre clases de tarde.",
        },
    ],
    "Persona B — student, ES": [
        {
            "category": "spaces",
            "raw_text": "Las aulas del edificio de Deusto Business School tienen muy poca luz natural y las sillas están rotas en la sala 12.",
        },
        {
            "category": "campus_life",
            "raw_text": "Me encanta el nuevo espacio de estudio en la biblioteca, genial trabajo del equipo de infraestructuras, se nota la mejora.",
        },
    ],
    "Persona C — staff, ES": [
        {
            "category": "spaces",
            "raw_text": "El ascensor del edificio central lleva averiado dos semanas y dificulta mucho el acceso a compañeros con movilidad reducida.",
            "context_text": "Ya se ha avisado a mantenimiento por email sin respuesta.",
        },
        {
            "category": "digital",
            "raw_text": "La plataforma del campus virtual se cae constantemente al subir archivos grandes, llevamos semanas con este problema.",
        },
        {
            "category": "spaces",
            "raw_text": "Hay un cable eléctrico expuesto junto a la escalera principal del edificio central. Es peligroso y deberían revisarlo cuanto antes por seguridad.",
        },
    ],
    "Persona D — faculty, EN": [
        {
            "category": "teaching",
            "raw_text": "Exam schedules keep overlapping across different degree programmes, which is unfair to students taking cross-listed courses.",
        },
        {
            "category": "spaces",
            "raw_text": "Most classrooms in the new wing still don't have working projectors, which makes it hard to teach with slides or video.",
        },
    ],
    "Persona E — researcher, ES": [
        {
            "category": "campus_life",
            "raw_text": "No hay espacios dedicados de trabajo tranquilo para investigadores predoctorales, siempre competimos por las salas con estudiantes de grado.",
        },
        {
            "category": "spaces",
            "raw_text": "El parking de investigadores está siempre lleno antes de las 9, deberíamos tener más plazas reservadas o un sistema de turnos.",
        },
    ],
    "Persona F — student, ES (spam demo)": [
        {
            "category": "other",
            "raw_text": "Click here now http://totally-legit-offer.example http://another-link.example gana dinero rapido!!! comprar seguidores ya",
        },
    ],
}

# Which submissions (by 0-based index within their persona's list) other
# personas agree with — builds up realistic "most supported" ordering in the
# community feed. Tuples: (agreeing persona, target persona, target index)
AGREEMENT_PLAN = [
    ("Persona B — student, ES", "Persona A — student, ES", 0),   # wifi issue
    ("Persona C — staff, ES", "Persona A — student, ES", 0),
    ("Persona D — faculty, EN", "Persona A — student, ES", 0),
    ("Persona E — researcher, ES", "Persona A — student, ES", 0),
    ("Persona A — student, ES", "Persona C — staff, ES", 2),      # exposed cable (safety)
    ("Persona B — student, ES", "Persona C — staff, ES", 2),
    ("Persona A — student, ES", "Persona C — staff, ES", 0),      # broken elevator
    ("Persona E — researcher, ES", "Persona C — staff, ES", 0),
    ("Persona B — student, ES", "Persona D — faculty, EN", 1),    # projectors
    ("Persona A — student, ES", "Persona E — researcher, ES", 0), # research spaces
]


def main() -> None:
    wait_for_backend()

    clients: dict[str, ApiClient] = {}
    submission_ids: dict[str, list[str]] = {}

    print("\n=== 1. Creating anonymous sessions (role self-selection, no PII) ===")
    for persona in PERSONAS:
        client = ApiClient(persona["label"])
        res = client.post("/auth/dev-login", {"role_group": persona["role_group"], "lang_pref": persona["lang_pref"]})
        clients[persona["label"]] = client
        print(f"✓ {persona['label']} — session created (role_group={res['role_group']}, lang_pref={res['lang_pref']})")

    print("\n=== 2. Submitting realistic community proposals (AI processing runs on each) ===")
    for persona in PERSONAS:
        label = persona["label"]
        client = clients[label]
        submission_ids[label] = []
        for sub in SUBMISSIONS_BY_PERSONA.get(label, []):
            res = client.post("/submissions", {
                "category": sub["category"],
                "raw_text": sub["raw_text"],
                "context_text": sub.get("context_text"),
                "lang": persona["lang_pref"],
            })
            submission_ids[label].append(res["id"])
            sla = datetime.fromisoformat(res["sla_deadline"].replace("Z", "+00:00")).strftime("%m/%d/%Y")
            flag = "  ⚑ FLAGGED by moderation pre-screen (excluded from public feed)" if res["moderation_flagged"] else ""
            print(f"✓ {label}: \"{sub['raw_text'][:55]}...\" -> {res['status']}, SLA {sla}{flag}")

    print("\n=== 3. Cross-session agreements (builds up 'most supported' ordering) ===")
    for agreeing_label, target_label, idx in AGREEMENT_PLAN:
        submission_id = submission_ids[target_label][idx]
        if not submission_id:
            continue
        try:
            res = clients[agreeing_label].post(f"/feed/{submission_id}/agree")
            print(f"✓ {agreeing_label} agreed with {target_label}'s submission #{idx} -> {res['new_count']} total agreements")
        except RuntimeError as err:
            print(f"… skipped ({err})")

    print("\n=== 4. Warming personalised recommendations for a couple of personas ===")
    for label in ["Persona A — student, ES", "Persona C — staff, ES"]:
        res = clients[label].get("/recommendations")
        print(f"✓ {label} recommendations (source: {res['ai_source']}):")
        for r in res["recommendations"]:
            print(f"   - {r['opportunity']['title']} (score {r['relevance_score']}) — \"{r['reason']}\"")

    print("\n=== 5. Admin triage: routing, AI-drafted responses, and one overdue example ===")
    admin = ApiClient("Admin")
    admin_login = admin.post("/auth/admin/login", {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    print(f"✓ Logged in as admin: {admin_login['display_name']} ({admin_login['team']})")

    wifi_id = submission_ids["Persona A — student, ES"][0]
    elevator_id = submission_ids["Persona C — staff, ES"][0]
    cable_id = submission_ids["Persona C — staff, ES"][2]
    projectors_id = submission_ids["Persona D — faculty, EN"][1]
    cafeteria_id = submission_ids["Persona A — student, ES"][1]

    # 5a. Full loop: draft with AI, edit it, send it, mark resolved.
    admin.patch(f"/admin/submissions/{wifi_id}", {"status": "in_review", "responsible_team": "IT Services Helpdesk"})
    wifi_draft = admin.post(f"/admin/submissions/{wifi_id}/draft", {
        "action_status": "investigating",
        "known_context": "El equipo de IT ha diagnosticado un fallo en el switch de la segunda planta. Hardware pedido, instalación prevista en 3 semanas. Se ha instalado un punto de acceso provisional mientras tanto.",
    })
    print(f"✓ AI draft generated for the wifi submission:\n   \"{wifi_draft['draft']}\"")
    edited_wifi_response = f"{wifi_draft['draft']} — Actualización: el punto de acceso provisional ya está activo en la sala de estudio de la segunda planta."
    admin.post(f"/admin/submissions/{wifi_id}/respond", {
        "response_text": edited_wifi_response,
        "ai_draft_used": True,
        "ai_draft_edited_pct": 0.18,
        "new_status": "resolved",
    })
    print("✓ Response sent (AI draft, human-edited) and status set to resolved")

    # 5b. Safety-flagged submission: high urgency, fast routing, quick response.
    admin.patch(f"/admin/submissions/{cable_id}", {
        "status": "in_review", "responsible_team": "Facilities Management Team",
        "internal_notes": "Escalado como riesgo de seguridad.",
    })
    admin.post(f"/admin/submissions/{cable_id}/respond", {
        "response_text": "Hemos enviado a un técnico de mantenimiento de urgencia esta misma mañana — el cable ha sido cubierto y asegurado. Gracias por avisar tan rápido, este tipo de aviso nos ayuda a actuar antes de que pase algo grave.",
        "ai_draft_used": False,
        "new_status": "resolved",
    })
    print("✓ Safety-flagged submission (exposed cable) resolved same-day")

    # 5c. In progress, routed, no response yet — shows a live in-review state.
    admin.patch(f"/admin/submissions/{elevator_id}", {"status": "in_review", "responsible_team": "Facilities Management Team"})
    print("✓ Elevator submission routed and marked in_review (no response yet — demonstrates a live queue item)")

    # 5d. Deliberately overdue: SLA deadline set in the past, left unresolved,
    # to populate the admin dashboard's "overdue" counter realistically.
    past_deadline = (datetime.now(timezone.utc) - timedelta(days=3)).isoformat()
    admin.patch(f"/admin/submissions/{projectors_id}", {
        "status": "routed", "responsible_team": "Facilities Management Team", "sla_deadline": past_deadline,
    })
    print("✓ Projectors submission routed with an SLA deadline already 3 days in the past (overdue demo)")

    # 5e. Positive-sentiment submission: acknowledged publicly, resolved.
    admin.post(f"/admin/submissions/{cafeteria_id}/respond", {
        "response_text": "Buena observación — hemos ampliado el horario de la cafetería los viernes hasta las 19:00 a partir de la semana que viene. Gracias por decirlo con datos concretos, nos ayuda a priorizar.",
        "ai_draft_used": False,
        "new_status": "resolved",
    })
    print("✓ Cafeteria hours submission acknowledged and resolved")

    print("\n=== 6. Final public stats snapshot ===")
    stats = httpx.get(f"{BASE_URL}/api/stats", timeout=10.0).json()
    print(stats)

    print("\n✅ Demo data seeded. See README.md → 'Demo user journey' for a step-by-step walkthrough using this data.")


if __name__ == "__main__":
    try:
        main()
    except Exception as err:
        print(f"\n❌ Seeding failed: {err}", file=sys.stderr)
        sys.exit(1)
