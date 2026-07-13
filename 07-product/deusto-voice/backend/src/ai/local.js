// Fully local, dependency-free heuristic implementations of the four AI
// modules described in 06-implement/ai-engine-spec.md. These run with zero
// external calls so the whole platform works out of the box without an
// ANTHROPIC_API_KEY. When a key IS configured, claude.js is used instead
// (see aiEngine.js for the switch).

const CATEGORY_KEYWORDS = {
  spaces: [
    "wifi", "wi-fi", "aula", "aulas", "biblioteca", "edificio", "espacio", "espacios",
    "silla", "sillas", "mesa", "mesas", "luz", "iluminación", "calefacción", "aire acondicionado",
    "ruido", "limpieza", "baño", "baños", "ascensor", "parking", "aparcamiento", "sala", "salas",
    "classroom", "building", "space", "library", "noise", "cleaning", "elevator",
  ],
  teaching: [
    "profesor", "profesora", "docente", "asignatura", "examen", "exámenes", "clase", "clases",
    "horario de clase", "temario", "evaluación", "nota", "notas", "tutoría", "syllabus",
    "teacher", "professor", "exam", "course", "lecture", "grading", "curriculum",
  ],
  services: [
    "secretaría", "matrícula", "beca", "becas", "biblioteca", "cafetería", "comedor",
    "servicio", "servicios", "administración", "tramite", "trámite", "certificado",
    "registrar", "scholarship", "cafeteria", "administration", "service",
  ],
  digital: [
    "campus virtual", "plataforma", "app", "aplicación", "moodle", "contraseña", "login",
    "acceso", "sistema", "software", "correo", "email", "conexión", "servidor", "wifi",
    "platform", "password", "system", "server", "portal",
  ],
  campus_life: [
    "evento", "eventos", "actividad", "actividades", "club", "asociación", "deporte",
    "deportes", "fiesta", "cultura", "voluntariado", "convivencia", "ambiente",
    "event", "activity", "club", "sports", "culture", "volunteering", "community",
  ],
};

const POSITIVE_WORDS = [
  "genial", "excelente", "encanta", "gracias", "bien", "bueno", "buena", "mejora", "contento",
  "contenta", "feliz", "satisfecho", "satisfecha", "great", "excellent", "love", "thanks",
  "good", "happy", "improved", "amazing",
];

const NEGATIVE_WORDS = [
  "mal", "malo", "mala", "problema", "roto", "rota", "fallo", "queja", "molesto", "molesta",
  "frustrado", "frustrada", "horrible", "terrible", "nunca", "imposible", "harto", "harta",
  "bad", "broken", "problem", "complaint", "annoyed", "frustrated", "awful", "never", "impossible",
];

const HIGH_URGENCY_WORDS = [
  "peligro", "peligroso", "peligrosa", "emergencia", "urgente", "seguridad", "riesgo",
  "acoso", "amenaza", "incendio", "herido", "accidente", "danger", "dangerous", "emergency",
  "urgent", "safety", "risk", "harassment", "threat", "injury", "accident",
];

const MEDIUM_URGENCY_WORDS = [
  "cuanto antes", "lo antes posible", "importante", "necesito", "roto desde hace",
  "llevamos semanas", "llevo semanas", "asap", "important", "needed", "for weeks",
];

// Very small demo blocklist. Real deployments should use a maintained
// moderation service; this is deliberately conservative (biased toward
// NOT flagging) per the spec's "err heavily toward is_appropriate: true".
const HARASSMENT_PATTERNS = [
  /\b(idiota|imbécil|estúpid[oa]|inútil|basura)\b.{0,30}\b(profesor|profesora|decano|decana|rector|rectora)\b/i,
  /\b(idiot|stupid|useless|garbage)\b.{0,30}\b(professor|dean|rector)\b/i,
];
const SPAM_PATTERNS = [
  /https?:\/\/\S+.*https?:\/\/\S+/i, // multiple links
  /(.)\1{9,}/, // any character repeated 10+ times
  /\b(comprar seguidores|free followers|click here now|gana dinero rápido)\b/i,
];

const NAME_LIKE = /\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+ [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)\b/g;
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_RE = /\b(?:\+?\d{1,3}[\s.-]?)?(?:\d{3}[\s.-]?){2,3}\d{2,4}\b/g;

function redactPII(text) {
  return text
    .replace(EMAIL_RE, "[REDACTED]")
    .replace(PHONE_RE, "[REDACTED]")
    .replace(NAME_LIKE, "[REDACTED]");
}

function scoreKeywords(text, list) {
  const lower = text.toLowerCase();
  let hits = 0;
  for (const kw of list) {
    if (lower.includes(kw)) hits += 1;
  }
  return hits;
}

function detectCategory(text, categoryHint) {
  let best = "other";
  let bestScore = 0;
  const scores = {};
  for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
    const s = scoreKeywords(text, kws);
    scores[cat] = s;
    if (s > bestScore) {
      bestScore = s;
      best = cat;
    }
  }
  // If nothing matched, fall back to the user's own category selection.
  if (bestScore === 0) {
    return { category: categoryHint || "other", confidence: 0.4 };
  }
  const totalHits = Object.values(scores).reduce((a, b) => a + b, 0);
  const confidence = Math.min(0.95, 0.5 + bestScore / Math.max(totalHits, 1) * 0.45);
  return { category: best, confidence: Number(confidence.toFixed(2)) };
}

function detectSentiment(text) {
  const lower = text.toLowerCase();
  let pos = 0;
  let neg = 0;
  for (const w of POSITIVE_WORDS) if (lower.includes(w)) pos += 1;
  for (const w of NEGATIVE_WORDS) if (lower.includes(w)) neg += 1;
  if (pos === 0 && neg === 0) return 0;
  const raw = (pos - neg) / (pos + neg);
  return Number(raw.toFixed(2));
}

function detectUrgency(text) {
  const lower = text.toLowerCase();
  if (HIGH_URGENCY_WORDS.some((w) => lower.includes(w))) return "high";
  if (MEDIUM_URGENCY_WORDS.some((w) => lower.includes(w))) return "medium";
  return "low";
}

function extractThemes(text, category) {
  const lower = text.toLowerCase();
  const themes = new Set();
  const allKeywords = CATEGORY_KEYWORDS[category] || [];
  for (const kw of allKeywords) {
    if (lower.includes(kw) && kw.length > 3) {
      themes.add(kw.replace(/\s+/g, "-"));
      if (themes.size >= 3) break;
    }
  }
  if (themes.size === 0) themes.add(category);
  return Array.from(themes).slice(0, 3);
}

function detectLanguage(text) {
  const esMarkers = ["que", "para", "está", "cómo", "el ", "la ", "los ", "las ", "de ", "en "];
  const enMarkers = ["the ", "is ", "are ", "and ", "for ", "with ", "this "];
  const lower = ` ${text.toLowerCase()} `;
  const esScore = esMarkers.filter((m) => lower.includes(m)).length;
  const enScore = enMarkers.filter((m) => lower.includes(m)).length;
  if (esScore === 0 && enScore === 0) return "other";
  return esScore >= enScore ? "es" : "en";
}

const ROUTING_TABLE = {
  spaces: "Facilities Management Team",
  teaching: "Academic Affairs Office",
  services: "Student Services Department",
  digital: "IT Services Helpdesk",
  campus_life: "Student Experience Team",
  other: "Student Services Department",
};

export function localProcessSubmission({ raw_text, category_hint }) {
  const { category, confidence } = detectCategory(raw_text, category_hint);
  const cleaned_text = redactPII(raw_text.trim());
  const isQuestion = /\?\s*$/.test(raw_text.trim()) || /^(por qué|por que|cómo|como|qué|que|cuándo|cuando|why|how|what|when)\b/i.test(raw_text.trim());

  return {
    cleaned_text,
    category,
    category_confidence: confidence,
    sentiment: detectSentiment(raw_text),
    urgency: detectUrgency(raw_text),
    themes: extractThemes(raw_text, category),
    language_detected: detectLanguage(raw_text),
    is_question: isQuestion,
    routing_suggestion: ROUTING_TABLE[category] || ROUTING_TABLE.other,
    source: "local",
  };
}

export function localModerate(text) {
  for (const re of HARASSMENT_PATTERNS) {
    if (re.test(text)) {
      return { is_appropriate: false, flag_reason: "harassment", confidence: 0.75, source: "local" };
    }
  }
  for (const re of SPAM_PATTERNS) {
    if (re.test(text)) {
      return { is_appropriate: false, flag_reason: "spam", confidence: 0.7, source: "local" };
    }
  }
  return { is_appropriate: true, flag_reason: "none", confidence: 0.6, source: "local" };
}

// Simple rule-based scoring: overlap between the user's recent themes /
// agreed categories and each opportunity's category + role targeting,
// with a small recency boost for opportunities closing soon.
export function localRecommend({ profile, opportunities }) {
  const now = Date.now();
  const scored = opportunities
    .filter((o) => o.target_roles.includes(profile.role_group))
    .map((o) => {
      let score = 0.3; // baseline: role-eligible
      if (profile.submission_themes?.some((t) => o.category === t || t.includes(o.category))) score += 0.3;
      if (profile.agreed_categories?.includes(o.category)) score += 0.25;
      if (profile.submission_count > 0 && o.category === profile.top_category) score += 0.15;

      const daysLeft = o.date_to ? (new Date(o.date_to).getTime() - now) / 86400000 : 999;
      if (daysLeft > 0 && daysLeft < 7) score += 0.05; // closing soon nudge

      score = Math.min(0.98, Number(score.toFixed(2)));

      const reasonEs = buildLocalReason(o, profile, "es");
      const reasonEn = buildLocalReason(o, profile, "en");

      return {
        opportunity_id: o.id,
        relevance_score: score,
        reason: profile.lang_pref === "en" ? reasonEn : reasonEs,
      };
    })
    .sort((a, b) => b.relevance_score - a.relevance_score)
    .filter((r) => r.relevance_score >= 0.3)
    .slice(0, 3);

  return { recommendations: scored, source: "local" };
}

function buildLocalReason(o, profile, lang) {
  const matchedTheme = profile.submission_themes?.find((t) => o.category === t || t.includes(o.category));
  if (lang === "en") {
    if (matchedTheme) {
      return `You've raised ${o.category.replace("_", " ")} topics before — this directly relates to what you care about.`;
    }
    if (profile.agreed_categories?.includes(o.category)) {
      return `You've supported similar ${o.category.replace("_", " ")} submissions from others in the community.`;
    }
    return `Open to your role and closing soon — a quick way to have your say.`;
  }
  if (matchedTheme) {
    return `Has planteado temas de ${o.category.replace("_", " ")} antes — esto conecta directamente con lo que te importa.`;
  }
  if (profile.agreed_categories?.includes(o.category)) {
    return `Has apoyado propuestas similares de ${o.category.replace("_", " ")} de otras personas de la comunidad.`;
  }
  return `Disponible para tu perfil y cierra pronto — una forma rápida de participar.`;
}

const STATUS_LABELS_ES = {
  investigating: "está investigando el problema",
  in_progress: "ya está trabajando en ello",
  resolved: "ya lo ha resuelto",
  planned: "lo tiene planificado para las próximas semanas",
  declined: "no va a poder actuar sobre esto por ahora",
};

export function localDraftResponse({ submission_text, category, responsible_team, action_status, known_context, lang }) {
  const isEn = lang === "en";
  const statusPhraseEs = STATUS_LABELS_ES[action_status] || "estamos revisando esto";
  const context = known_context?.trim();

  if (isEn) {
    const parts = [
      `Thanks for flagging this — we understand how this affects you.`,
      action_status === "resolved"
        ? `This has been resolved.`
        : action_status === "declined"
        ? `We've reviewed this and, for now, we won't be able to act on it directly.`
        : `${responsible_team} is on this and it's actively being worked on.`,
      context ? context : `We'll share a concrete update as soon as we have one.`,
      `If anything changes on your end, let us know through the platform.`,
    ];
    return parts.join(" ");
  }

  const parts = [
    `Gracias por comunicarlo — entendemos cómo te afecta esta situación.`,
    `El equipo de ${responsible_team} ${statusPhraseEs}.`,
    context ? context : `Te compartiremos una actualización concreta en cuanto la tengamos.`,
    `Si la situación cambia por tu parte, avísanos a través de la plataforma.`,
  ];
  return parts.join(" ");
}
