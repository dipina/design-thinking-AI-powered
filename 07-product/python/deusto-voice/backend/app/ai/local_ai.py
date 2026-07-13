"""Fully local, dependency-free heuristic implementations of the four AI
modules described in ai-engine-spec.md. These run with zero external calls
so the whole platform works out of the box without an ANTHROPIC_API_KEY.
When a key IS configured, claude_ai.py is used instead (see engine.py for
the switch). Ported 1:1 from the original Node implementation (local.js).
"""
import re
from typing import Optional

CATEGORY_KEYWORDS = {
    "spaces": [
        "wifi", "wi-fi", "aula", "aulas", "biblioteca", "edificio", "espacio", "espacios",
        "silla", "sillas", "mesa", "mesas", "luz", "iluminación", "calefacción", "aire acondicionado",
        "ruido", "limpieza", "baño", "baños", "ascensor", "parking", "aparcamiento", "sala", "salas",
        "classroom", "building", "space", "library", "noise", "cleaning", "elevator",
    ],
    "teaching": [
        "profesor", "profesora", "docente", "asignatura", "examen", "exámenes", "clase", "clases",
        "horario de clase", "temario", "evaluación", "nota", "notas", "tutoría", "syllabus",
        "teacher", "professor", "exam", "course", "lecture", "grading", "curriculum",
    ],
    "services": [
        "secretaría", "matrícula", "beca", "becas", "biblioteca", "cafetería", "comedor",
        "servicio", "servicios", "administración", "tramite", "trámite", "certificado",
        "registrar", "scholarship", "cafeteria", "administration", "service",
    ],
    "digital": [
        "campus virtual", "plataforma", "app", "aplicación", "moodle", "contraseña", "login",
        "acceso", "sistema", "software", "correo", "email", "conexión", "servidor", "wifi",
        "platform", "password", "system", "server", "portal",
    ],
    "campus_life": [
        "evento", "eventos", "actividad", "actividades", "club", "asociación", "deporte",
        "deportes", "fiesta", "cultura", "voluntariado", "convivencia", "ambiente",
        "event", "activity", "club", "sports", "culture", "volunteering", "community",
    ],
}

POSITIVE_WORDS = [
    "genial", "excelente", "encanta", "gracias", "bien", "bueno", "buena", "mejora", "contento",
    "contenta", "feliz", "satisfecho", "satisfecha", "great", "excellent", "love", "thanks",
    "good", "happy", "improved", "amazing",
]

NEGATIVE_WORDS = [
    "mal", "malo", "mala", "problema", "roto", "rota", "fallo", "queja", "molesto", "molesta",
    "frustrado", "frustrada", "horrible", "terrible", "nunca", "imposible", "harto", "harta",
    "bad", "broken", "problem", "complaint", "annoyed", "frustrated", "awful", "never", "impossible",
]

HIGH_URGENCY_WORDS = [
    "peligro", "peligroso", "peligrosa", "emergencia", "urgente", "seguridad", "riesgo",
    "acoso", "amenaza", "incendio", "herido", "accidente", "danger", "dangerous", "emergency",
    "urgent", "safety", "risk", "harassment", "threat", "injury", "accident",
]

MEDIUM_URGENCY_WORDS = [
    "cuanto antes", "lo antes posible", "importante", "necesito", "roto desde hace",
    "llevamos semanas", "llevo semanas", "asap", "important", "needed", "for weeks",
]

# Very small demo blocklist. Real deployments should use a maintained
# moderation service; this is deliberately conservative (biased toward
# NOT flagging) per the spec's "err heavily toward is_appropriate: true".
HARASSMENT_PATTERNS = [
    re.compile(r"\b(idiota|imbécil|estúpid[oa]|inútil|basura)\b.{0,30}\b(profesor|profesora|decano|decana|rector|rectora)\b", re.IGNORECASE),
    re.compile(r"\b(idiot|stupid|useless|garbage)\b.{0,30}\b(professor|dean|rector)\b", re.IGNORECASE),
]
SPAM_PATTERNS = [
    re.compile(r"https?://\S+.*https?://\S+", re.IGNORECASE | re.DOTALL),  # multiple links
    re.compile(r"(.)\1{9,}"),  # any character repeated 10+ times
    re.compile(r"\b(comprar seguidores|free followers|click here now|gana dinero rápido|gana dinero rapido)\b", re.IGNORECASE),
]

NAME_LIKE = re.compile(r"\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+ [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)\b")
EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
PHONE_RE = re.compile(r"\b(?:\+?\d{1,3}[\s.-]?)?(?:\d{3}[\s.-]?){2,3}\d{2,4}\b")

ROUTING_TABLE = {
    "spaces": "Facilities Management Team",
    "teaching": "Academic Affairs Office",
    "services": "Student Services Department",
    "digital": "IT Services Helpdesk",
    "campus_life": "Student Experience Team",
    "other": "Student Services Department",
}


def redact_pii(text: str) -> str:
    text = EMAIL_RE.sub("[REDACTED]", text)
    text = PHONE_RE.sub("[REDACTED]", text)
    text = NAME_LIKE.sub("[REDACTED]", text)
    return text


def _score_keywords(text: str, words: list[str]) -> int:
    lower = text.lower()
    return sum(1 for kw in words if kw in lower)


def detect_category(text: str, category_hint: Optional[str]) -> tuple[str, float]:
    best = "other"
    best_score = 0
    scores: dict[str, int] = {}
    for cat, kws in CATEGORY_KEYWORDS.items():
        s = _score_keywords(text, kws)
        scores[cat] = s
        if s > best_score:
            best_score = s
            best = cat

    if best_score == 0:
        return (category_hint or "other", 0.4)

    total_hits = sum(scores.values())
    confidence = min(0.95, 0.5 + (best_score / max(total_hits, 1)) * 0.45)
    return (best, round(confidence, 2))


def detect_sentiment(text: str) -> float:
    lower = text.lower()
    pos = sum(1 for w in POSITIVE_WORDS if w in lower)
    neg = sum(1 for w in NEGATIVE_WORDS if w in lower)
    if pos == 0 and neg == 0:
        return 0.0
    return round((pos - neg) / (pos + neg), 2)


def detect_urgency(text: str) -> str:
    lower = text.lower()
    if any(w in lower for w in HIGH_URGENCY_WORDS):
        return "high"
    if any(w in lower for w in MEDIUM_URGENCY_WORDS):
        return "medium"
    return "low"


def extract_themes(text: str, category: str) -> list[str]:
    lower = text.lower()
    themes: list[str] = []
    for kw in CATEGORY_KEYWORDS.get(category, []):
        if kw in lower and len(kw) > 3:
            theme = kw.replace(" ", "-")
            if theme not in themes:
                themes.append(theme)
            if len(themes) >= 3:
                break
    if not themes:
        themes.append(category)
    return themes[:3]


def detect_language(text: str) -> str:
    es_markers = ["que", "para", "está", "cómo", "el ", "la ", "los ", "las ", "de ", "en "]
    en_markers = ["the ", "is ", "are ", "and ", "for ", "with ", "this "]
    lower = f" {text.lower()} "
    es_score = sum(1 for m in es_markers if m in lower)
    en_score = sum(1 for m in en_markers if m in lower)
    if es_score == 0 and en_score == 0:
        return "other"
    return "es" if es_score >= en_score else "en"


QUESTION_START = re.compile(r"^(por qué|por que|cómo|como|qué|que|cuándo|cuando|why|how|what|when)\b", re.IGNORECASE)


def local_process_submission(raw_text: str, category_hint: Optional[str]) -> dict:
    category, confidence = detect_category(raw_text, category_hint)
    cleaned_text = redact_pii(raw_text.strip())
    stripped = raw_text.strip()
    is_question = stripped.endswith("?") or bool(QUESTION_START.match(stripped))

    return {
        "cleaned_text": cleaned_text,
        "category": category,
        "category_confidence": confidence,
        "sentiment": detect_sentiment(raw_text),
        "urgency": detect_urgency(raw_text),
        "themes": extract_themes(raw_text, category),
        "language_detected": detect_language(raw_text),
        "is_question": is_question,
        "routing_suggestion": ROUTING_TABLE.get(category, ROUTING_TABLE["other"]),
        "source": "local",
    }


def local_moderate(text: str) -> dict:
    for pattern in HARASSMENT_PATTERNS:
        if pattern.search(text):
            return {"is_appropriate": False, "flag_reason": "harassment", "confidence": 0.75, "source": "local"}
    for pattern in SPAM_PATTERNS:
        if pattern.search(text):
            return {"is_appropriate": False, "flag_reason": "spam", "confidence": 0.7, "source": "local"}
    return {"is_appropriate": True, "flag_reason": "none", "confidence": 0.6, "source": "local"}


def _build_local_reason(opportunity: dict, profile: dict, lang: str) -> str:
    themes = profile.get("submission_themes") or []
    category = opportunity["category"] or ""
    matched_theme = next((t for t in themes if category == t or (t and category and t in category)), None)
    agreed_categories = profile.get("agreed_categories") or []
    category_label = category.replace("_", " ")

    if lang == "en":
        if matched_theme:
            return f"You've raised {category_label} topics before — this directly relates to what you care about."
        if category in agreed_categories:
            return f"You've supported similar {category_label} submissions from others in the community."
        return "Open to your role and closing soon — a quick way to have your say."

    if matched_theme:
        return f"Has planteado temas de {category_label} antes — esto conecta directamente con lo que te importa."
    if category in agreed_categories:
        return f"Has apoyado propuestas similares de {category_label} de otras personas de la comunidad."
    return "Disponible para tu perfil y cierra pronto — una forma rápida de participar."


def local_recommend(profile: dict, opportunities: list[dict]) -> dict:
    import datetime

    now = datetime.datetime.now(datetime.timezone.utc)
    scored = []
    for o in opportunities:
        if profile["role_group"] not in (o["target_roles"] or []):
            continue

        score = 0.3  # baseline: role-eligible
        themes = profile.get("submission_themes") or []
        category = o["category"] or ""
        if any(category == t or (t and category and t in category) for t in themes):
            score += 0.3
        if category in (profile.get("agreed_categories") or []):
            score += 0.25
        if profile.get("submission_count", 0) > 0 and category == profile.get("top_category"):
            score += 0.15

        date_to = o.get("date_to")
        if date_to is not None:
            days_left = (date_to - now).total_seconds() / 86400
            if 0 < days_left < 7:
                score += 0.05

        score = min(0.98, round(score, 2))
        lang = profile.get("lang_pref", "es")
        reason = _build_local_reason(o, profile, "en" if lang == "en" else "es")

        scored.append({"opportunity_id": o["id"], "relevance_score": score, "reason": reason})

    scored.sort(key=lambda r: r["relevance_score"], reverse=True)
    scored = [r for r in scored if r["relevance_score"] >= 0.3][:3]
    return {"recommendations": scored, "source": "local"}


STATUS_LABELS_ES = {
    "investigating": "está investigando el problema",
    "in_progress": "ya está trabajando en ello",
    "resolved": "ya lo ha resuelto",
    "planned": "lo tiene planificado para las próximas semanas",
    "declined": "no va a poder actuar sobre esto por ahora",
}


def local_draft_response(
    submission_text: str,
    category: str,
    responsible_team: str,
    action_status: str,
    known_context: str,
    lang: str,
) -> str:
    is_en = lang == "en"
    context = (known_context or "").strip()

    if is_en:
        parts = [
            "Thanks for flagging this — we understand how this affects you.",
            "This has been resolved." if action_status == "resolved"
            else ("We've reviewed this and, for now, we won't be able to act on it directly." if action_status == "declined"
                  else f"{responsible_team} is on this and it's actively being worked on."),
            context if context else "We'll share a concrete update as soon as we have one.",
            "If anything changes on your end, let us know through the platform.",
        ]
        return " ".join(parts)

    status_phrase = STATUS_LABELS_ES.get(action_status, "está revisando esto")
    parts = [
        "Gracias por comunicarlo — entendemos cómo te afecta esta situación.",
        f"El equipo de {responsible_team} {status_phrase}.",
        context if context else "Te compartiremos una actualización concreta en cuanto la tengamos.",
        "Si la situación cambia por tu parte, avísanos a través de la plataforma.",
    ]
    return " ".join(parts)
