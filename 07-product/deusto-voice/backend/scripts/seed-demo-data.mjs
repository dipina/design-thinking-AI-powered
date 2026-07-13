// Populates a fresh Deusto Voice deployment with realistic, synthetic
// community activity — by calling the real REST API, not by writing to the
// database directly. That means every submission actually goes through the
// AI engine (categorisation, sentiment, urgency, theme extraction, PII
// redaction, moderation), agreements are real toggles between distinct
// anonymous sessions, and admin responses go through the same draft/edit/send
// flow a real admin would use. This is the fastest way to see every feature
// described in the README "Demo user journey" actually working.
//
// Usage:
//   BASE_URL=http://localhost:4000 node scripts/seed-demo-data.mjs
//   (defaults to http://localhost:4000, which is the backend's own port —
//   run it from the host, or `docker compose exec backend npm run seed:demo`
//   to run it inside the backend container against itself.)
//
// Safe to re-run: it just adds another batch of anonymous sessions and
// submissions on top of whatever's already there — nothing is de-duplicated
// or deleted. For a clean slate, recreate the `db` volume instead.

const BASE_URL = process.env.BASE_URL || process.env.SEED_BASE_URL || "http://localhost:4000";
const ADMIN_EMAIL = process.env.ADMIN_DEFAULT_EMAIL || "admin@deusto.es";
const ADMIN_PASSWORD = process.env.ADMIN_DEFAULT_PASSWORD || "ChangeMe123!";

// --- tiny per-persona cookie jar over fetch ---------------------------------

function makeClient(label) {
  const jar = new Map(); // cookie name -> value

  function cookieHeader() {
    return Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join("; ");
  }

  function absorbSetCookies(res) {
    const setCookies = typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : (res.headers.get("set-cookie") ? [res.headers.get("set-cookie")] : []);
    for (const sc of setCookies) {
      const [pair] = sc.split(";");
      const idx = pair.indexOf("=");
      if (idx === -1) continue;
      jar.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }
  }

  async function call(method, path, body) {
    const headers = { "Content-Type": "application/json" };
    const cookies = cookieHeader();
    if (cookies) headers["Cookie"] = cookies;

    const res = await fetch(BASE_URL + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: "manual", // we drive OAuth ourselves elsewhere; not used here
    });
    absorbSetCookies(res);

    let data = null;
    const text = await res.text();
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }

    if (!res.ok) {
      const msg = (data && (data.message || data.error)) || `HTTP ${res.status}`;
      throw new Error(`[${label}] ${method} ${path} -> ${res.status} ${msg}`);
    }
    return data;
  }

  return {
    get: (p) => call("GET", p),
    post: (p, b) => call("POST", p, b || {}),
    patch: (p, b) => call("PATCH", p, b || {}),
  };
}

async function waitForBackend(retries = 30, delayMs = 2000) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`${BASE_URL}/health`);
      if (res.ok) {
        const health = await res.json();
        console.log(`✓ backend is up (AI mode: ${health.ai_mode}, Google SSO: ${health.google_login ? "enabled" : "disabled"})`);
        return;
      }
    } catch (e) { /* keep retrying */ }
    console.log(`… waiting for backend at ${BASE_URL} (${i + 1}/${retries})`);
    await new Promise((r) => setTimeout(r, delayMs));
  }
  throw new Error(`Backend at ${BASE_URL} never became healthy`);
}

// --- persona definitions -----------------------------------------------------
// role_group + lang_pref only — matching the anonymity-by-architecture model.
// The "persona" label below is a seed-script convenience for readable console
// output; it is never sent to the API or stored anywhere.

const personas = [
  { label: "Persona A — student, ES", role_group: "student", lang_pref: "es" },
  { label: "Persona B — student, ES", role_group: "student", lang_pref: "es" },
  { label: "Persona C — staff, ES", role_group: "staff", lang_pref: "es" },
  { label: "Persona D — faculty, EN", role_group: "faculty", lang_pref: "en" },
  { label: "Persona E — researcher, ES", role_group: "researcher", lang_pref: "es" },
  { label: "Persona F — student, ES (spam demo)", role_group: "student", lang_pref: "es" },
];

// Submissions per persona. Deliberately varied across all six categories,
// languages, sentiment, and urgency so the AI engine's categorisation,
// sentiment scoring, urgency detection, theme extraction, and moderation
// pre-screen all have something real to show.
const submissionsByPersona = {
  "Persona A — student, ES": [
    {
      category: "digital",
      raw_text: "El wifi del edificio 4 lleva meses roto y es imposible estudiar allí. Es urgente porque afecta a la conexión durante los exámenes online.",
      context_text: "Ocurre especialmente en la segunda planta, junto a la biblioteca.",
    },
    {
      category: "services",
      raw_text: "La cafetería cierra demasiado pronto los viernes y muchos nos quedamos sin comer entre clases de tarde.",
    },
  ],
  "Persona B — student, ES": [
    {
      category: "spaces",
      raw_text: "Las aulas del edificio de Deusto Business School tienen muy poca luz natural y las sillas están rotas en la sala 12.",
    },
    {
      category: "campus_life",
      raw_text: "Me encanta el nuevo espacio de estudio en la biblioteca, genial trabajo del equipo de infraestructuras, se nota la mejora.",
    },
  ],
  "Persona C — staff, ES": [
    {
      category: "spaces",
      raw_text: "El ascensor del edificio central lleva averiado dos semanas y dificulta mucho el acceso a compañeros con movilidad reducida.",
      context_text: "Ya se ha avisado a mantenimiento por email sin respuesta.",
    },
    {
      category: "digital",
      raw_text: "La plataforma del campus virtual se cae constantemente al subir archivos grandes, llevamos semanas con este problema.",
    },
    {
      category: "spaces",
      raw_text: "Hay un cable eléctrico expuesto junto a la escalera principal del edificio central. Es peligroso y deberían revisarlo cuanto antes por seguridad.",
    },
  ],
  "Persona D — faculty, EN": [
    {
      category: "teaching",
      raw_text: "Exam schedules keep overlapping across different degree programmes, which is unfair to students taking cross-listed courses.",
    },
    {
      category: "spaces",
      raw_text: "Most classrooms in the new wing still don't have working projectors, which makes it hard to teach with slides or video.",
    },
  ],
  "Persona E — researcher, ES": [
    {
      category: "campus_life",
      raw_text: "No hay espacios dedicados de trabajo tranquilo para investigadores predoctorales, siempre competimos por las salas con estudiantes de grado.",
    },
    {
      category: "spaces",
      raw_text: "El parking de investigadores está siempre lleno antes de las 9, deberíamos tener más plazas reservadas o un sistema de turnos.",
    },
  ],
  "Persona F — student, ES (spam demo)": [
    {
      category: "other",
      raw_text: "Click here now http://totally-legit-offer.example http://another-link.example gana dinero rapido!!! comprar seguidores ya",
    },
  ],
};

// Which submissions (by 0-based index within their persona's list) other
// personas agree with — builds up realistic "most supported" ordering in the
// community feed.
const agreementPlan = [
  // [agreeing persona, target persona, target submission index within that persona's list]
  ["Persona B — student, ES", "Persona A — student, ES", 0], // wifi issue
  ["Persona C — staff, ES", "Persona A — student, ES", 0],
  ["Persona D — faculty, EN", "Persona A — student, ES", 0],
  ["Persona E — researcher, ES", "Persona A — student, ES", 0],
  ["Persona A — student, ES", "Persona C — staff, ES", 2], // exposed cable (safety)
  ["Persona B — student, ES", "Persona C — staff, ES", 2],
  ["Persona A — student, ES", "Persona C — staff, ES", 0], // broken elevator
  ["Persona E — researcher, ES", "Persona C — staff, ES", 0],
  ["Persona B — student, ES", "Persona D — faculty, EN", 1], // projectors
  ["Persona A — student, ES", "Persona E — researcher, ES", 0], // research spaces
];

async function main() {
  await waitForBackend();

  const clients = {};
  const submissionIds = {}; // persona label -> [submission id, ...] in list order

  console.log("\n=== 1. Creating anonymous sessions (role self-selection, no PII) ===");
  for (const persona of personas) {
    const client = makeClient(persona.label);
    const res = await client.post("/api/auth/dev-login", {
      role_group: persona.role_group,
      lang_pref: persona.lang_pref,
    });
    clients[persona.label] = client;
    console.log(`✓ ${persona.label} — session created (role_group=${res.role_group}, lang_pref=${res.lang_pref})`);
  }

  console.log("\n=== 2. Submitting realistic community proposals (AI processing runs on each) ===");
  for (const persona of personas) {
    const client = clients[persona.label];
    submissionIds[persona.label] = [];
    for (const sub of submissionsByPersona[persona.label] || []) {
      const res = await client.post("/api/submissions", {
        category: sub.category,
        raw_text: sub.raw_text,
        context_text: sub.context_text,
        lang: persona.lang_pref,
      });
      submissionIds[persona.label].push(res.id);
      const flag = res.moderation_flagged ? "  ⚑ FLAGGED by moderation pre-screen (excluded from public feed)" : "";
      console.log(`✓ ${persona.label}: "${sub.raw_text.slice(0, 55)}..." -> ${res.status}, SLA ${new Date(res.sla_deadline).toLocaleDateString()}${flag}`);
    }
  }

  console.log("\n=== 3. Cross-session agreements (builds up 'most supported' ordering) ===");
  for (const [agreeingLabel, targetLabel, idx] of agreementPlan) {
    const submissionId = submissionIds[targetLabel][idx];
    if (!submissionId) continue;
    try {
      const res = await clients[agreeingLabel].post(`/api/feed/${submissionId}/agree`);
      console.log(`✓ ${agreeingLabel} agreed with ${targetLabel}'s submission #${idx} -> ${res.new_count} total agreements`);
    } catch (e) {
      console.log(`… skipped (${e.message})`);
    }
  }

  console.log("\n=== 4. Warming personalised recommendations for a couple of personas ===");
  for (const label of ["Persona A — student, ES", "Persona C — staff, ES"]) {
    const res = await clients[label].get("/api/recommendations");
    console.log(`✓ ${label} recommendations (source: ${res.ai_source}):`);
    for (const r of res.recommendations) {
      console.log(`   - ${r.opportunity.title} (score ${r.relevance_score}) — "${r.reason}"`);
    }
  }

  console.log("\n=== 5. Admin triage: routing, AI-drafted responses, and one overdue example ===");
  const admin = makeClient("Admin");
  const adminLogin = await admin.post("/api/auth/admin/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  console.log(`✓ Logged in as admin: ${adminLogin.display_name} (${adminLogin.team})`);

  const wifiId = submissionIds["Persona A — student, ES"][0];
  const elevatorId = submissionIds["Persona C — staff, ES"][0];
  const cableId = submissionIds["Persona C — staff, ES"][2];
  const projectorsId = submissionIds["Persona D — faculty, EN"][1];
  const cafeteriaId = submissionIds["Persona A — student, ES"][1];

  // 5a. Full loop: draft with AI, edit it, send it, mark resolved.
  await admin.patch(`/api/admin/submissions/${wifiId}`, {
    status: "in_review", responsible_team: "IT Services Helpdesk",
  });
  const wifiDraft = await admin.post(`/api/admin/submissions/${wifiId}/draft`, {
    action_status: "investigating",
    known_context: "El equipo de IT ha diagnosticado un fallo en el switch de la segunda planta. Hardware pedido, instalación prevista en 3 semanas. Se ha instalado un punto de acceso provisional mientras tanto.",
  });
  console.log(`✓ AI draft generated for the wifi submission:\n   "${wifiDraft.draft}"`);
  const editedWifiResponse = `${wifiDraft.draft} — Actualización: el punto de acceso provisional ya está activo en la sala de estudio de la segunda planta.`;
  await admin.post(`/api/admin/submissions/${wifiId}/respond`, {
    response_text: editedWifiResponse,
    ai_draft_used: true,
    ai_draft_edited_pct: 0.18,
    new_status: "resolved",
  });
  console.log("✓ Response sent (AI draft, human-edited) and status set to resolved");

  // 5b. Safety-flagged submission: high urgency, fast routing, quick response.
  await admin.patch(`/api/admin/submissions/${cableId}`, {
    status: "in_review", responsible_team: "Facilities Management Team", internal_notes: "Escalado como riesgo de seguridad.",
  });
  await admin.post(`/api/admin/submissions/${cableId}/respond`, {
    response_text: "Hemos enviado a un técnico de mantenimiento de urgencia esta misma mañana — el cable ha sido cubierto y asegurado. Gracias por avisar tan rápido, este tipo de aviso nos ayuda a actuar antes de que pase algo grave.",
    ai_draft_used: false,
    new_status: "resolved",
  });
  console.log("✓ Safety-flagged submission (exposed cable) resolved same-day");

  // 5c. In progress, routed, no response yet — shows a live in-review state.
  await admin.patch(`/api/admin/submissions/${elevatorId}`, {
    status: "in_review", responsible_team: "Facilities Management Team",
  });
  console.log("✓ Elevator submission routed and marked in_review (no response yet — demonstrates a live queue item)");

  // 5d. Deliberately overdue: SLA deadline set in the past, left unresolved,
  // to populate the admin dashboard's "overdue" counter realistically.
  await admin.patch(`/api/admin/submissions/${projectorsId}`, {
    status: "routed",
    responsible_team: "Facilities Management Team",
    sla_deadline: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  });
  console.log("✓ Projectors submission routed with an SLA deadline already 3 days in the past (overdue demo)");

  // 5e. Positive-sentiment submission: acknowledged publicly, resolved.
  await admin.post(`/api/admin/submissions/${cafeteriaId}/respond`, {
    response_text: "Buena observación — hemos ampliado el horario de la cafetería los viernes hasta las 19:00 a partir de la semana que viene. Gracias por decirlo con datos concretos, nos ayuda a priorizar.",
    ai_draft_used: false,
    new_status: "resolved",
  });
  console.log("✓ Cafeteria hours submission acknowledged and resolved");

  console.log("\n=== 6. Final public stats snapshot ===");
  const stats = await fetch(`${BASE_URL}/api/stats`).then((r) => r.json());
  console.log(stats);

  console.log("\n✅ Demo data seeded. See README.md → 'Demo user journey' for a step-by-step walkthrough using this data.");
}

main().catch((err) => {
  console.error("\n❌ Seeding failed:", err.message);
  process.exit(1);
});
