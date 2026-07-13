/* Deusto Voice — client app. Vanilla JS PWA per technical-spec.md §3. */

const state = {
  lang: localStorage.getItem("dv_lang") || "es",
  strings: {},
  session: null, // { authenticated, role_group, lang_pref }
  admin: null, // { authenticated, display_name, team, role }
  aiMode: null,
  authConfig: null, // { google_enabled, hosted_domain, dev_login_enabled }
  cache: { feed: null, mine: null, recs: null, adminSubs: null },
};

function t(key) {
  return state.strings[key] || key;
}

async function loadStrings() {
  const res = await fetch(`/i18n/${state.lang}.json`);
  state.strings = await res.json();
}

function toast(msg) {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove("show"), 2600);
}

function categoryLabel(cat) {
  const map = {
    spaces: "cat_spaces", teaching: "cat_teaching", services: "cat_services",
    digital: "cat_digital", campus_life: "cat_campus_life", other: "cat_other",
  };
  return t(map[cat] || "cat_other");
}

function statusLabel(status) {
  return t(`status_${status}`) || status;
}

function fmtDate(d) {
  if (!d) return "";
  const date = new Date(d);
  return date.toLocaleDateString(state.lang === "es" ? "es-ES" : "en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

// ---------- Routing ----------

const routes = {
  "": () => viewHome(),
  "/": () => viewHome(),
  "/login": (query) => viewLogin(query),
  "/submit": () => viewSubmit(),
  "/mine": () => viewMine(),
  "/feed": () => viewFeed(),
  "/foryou": () => viewForYou(),
  "/admin/login": () => viewAdminLogin(),
  "/admin": () => viewAdminDashboard(),
};

window.addEventListener("hashchange", render);
window.addEventListener("DOMContentLoaded", init);

async function init() {
  await loadStrings();
  document.documentElement.lang = state.lang;
  try {
    state.authConfig = await api.get("/auth/config");
  } catch (e) {
    state.authConfig = { google_enabled: false, dev_login_enabled: true };
  }
  try {
    const me = await api.get("/auth/me");
    state.session = me;
  } catch (e) { /* no session yet */ }
  try {
    const adminMe = await api.get("/auth/admin/me");
    state.admin = adminMe;
  } catch (e) { /* not admin */ }
  try {
    const health = await fetch("/health").then((r) => r.json());
    state.aiMode = health.ai_mode;
  } catch (e) { /* ignore */ }
  render();
}

function parseHash() {
  const raw = (location.hash || "#/").slice(1); // drop leading '#'
  const [path, queryStr] = raw.split("?");
  return { path: path || "/", query: new URLSearchParams(queryStr || "") };
}

function render() {
  const { path, query } = parseHash();
  const fn = routes[path] || routes["/"];
  fn(query);
}

function go(hash) {
  location.hash = hash;
}

// ---------- Shell ----------

function shell(contentHtml, { showTabbar = true, activeTab = "" } = {}) {
  const app = document.getElementById("app");
  app.innerHTML = `
    <div class="topbar">
      <div class="brand"><span class="dot"></span>${t("app_name")}</div>
      <button class="lang-toggle" id="langToggle">${t("lang_toggle")}</button>
    </div>
    <main id="main">${contentHtml}</main>
    ${showTabbar ? tabbarHtml(activeTab) : ""}
  `;
  const langBtn = document.getElementById("langToggle");
  if (langBtn) {
    langBtn.addEventListener("click", async () => {
      state.lang = state.lang === "es" ? "en" : "es";
      localStorage.setItem("dv_lang", state.lang);
      document.documentElement.lang = state.lang;
      await loadStrings();
      render();
    });
  }
}

function tabbarHtml(active) {
  const tabs = [
    { id: "home", hash: "#/", icon: "🏠", label: "nav_home" },
    { id: "submit", hash: "#/submit", icon: "✏️", label: "nav_submit" },
    { id: "feed", hash: "#/feed", icon: "💬", label: "nav_feed" },
    { id: "foryou", hash: "#/foryou", icon: "✨", label: "nav_foryou" },
    { id: "mine", hash: "#/mine", icon: "📋", label: "nav_mine" },
  ];
  return `<div class="tabbar">
    ${tabs.map((tab) => `
      <div class="tab ${active === tab.id ? "active" : ""}" data-hash="${tab.hash}">
        <span class="icon">${tab.icon}</span>${t(tab.label)}
      </div>`).join("")}
  </div>`;
}

document.addEventListener("click", (e) => {
  const tab = e.target.closest(".tab[data-hash]");
  if (tab) go(tab.dataset.hash);
});

function requireLogin() {
  if (!state.session || !state.session.authenticated) {
    go("#/login");
    return false;
  }
  return true;
}

// ---------- Home ----------

async function viewHome() {
  shell(`<div class="spinner"></div>`, { activeTab: "home" });
  let stats = null;
  try {
    stats = await api.get("/stats");
  } catch (e) { /* show without stats */ }

  const aiNote = state.aiMode
    ? `<div class="ai-mode-note">${state.aiMode === "claude" ? t("ai_mode_claude") : t("ai_mode_local")}</div>`
    : "";

  const loginCta = state.session?.authenticated
    ? `<button class="btn" id="goSubmit">${t("submit_button")} →</button>`
    : `<button class="btn" id="goLogin">${t("continue")} →</button>`;

  const html = `
    <div class="card">
      <h1>${t("welcome_title")}</h1>
      <p class="muted">${t("welcome_body")}</p>
      <div class="stats-grid">
        <div class="stat-box"><div class="num">${stats ? stats.submissions_this_month : "–"}</div><div class="label">${t("stat_submissions")}</div></div>
        <div class="stat-box"><div class="num">${stats ? stats.sla_compliance_rate_pct + "%" : "–"}</div><div class="label">${t("stat_sla")}</div></div>
        <div class="stat-box"><div class="num">${stats ? stats.resolved_this_month : "–"}</div><div class="label">${t("stat_resolved")}</div></div>
        <div class="stat-box"><div class="num">${stats ? stats.active_opportunities : "–"}</div><div class="label">${t("stat_opportunities")}</div></div>
      </div>
      <div class="mt">${loginCta}</div>
    </div>
    <p class="footer-note">${t("footer_governance")}</p>
    ${aiNote}
    <p class="footer-note"><a href="#/admin/login">${t("nav_admin")} →</a></p>
  `;
  shell(html, { activeTab: "home" });
  document.getElementById("goLogin")?.addEventListener("click", () => go("#/login"));
  document.getElementById("goSubmit")?.addEventListener("click", () => go("#/submit"));
}

// ---------- Login (dev-login stand-in for SAML SSO) ----------

const ERROR_MESSAGES = {
  not_a_deusto_account: "login_error_wrong_domain",
  google_denied: "login_error_cancelled",
  state_mismatch: "login_error_generic",
  expired_or_missing_state: "login_error_expired",
  google_login_failed: "login_error_generic",
  google_login_not_configured: "login_error_generic",
};

function viewLogin(query) {
  query = query || new URLSearchParams();
  const googleVerified = query.get("google") === "1";
  const errorCode = query.get("error");
  const cfg = state.authConfig || { google_enabled: false, dev_login_enabled: true, hosted_domain: "deusto.es" };

  let selected = null;
  const roles = [
    { id: "student", label: "role_student" },
    { id: "staff", label: "role_staff" },
    { id: "faculty", label: "role_faculty" },
    { id: "researcher", label: "role_researcher" },
  ];

  const googleSection = cfg.google_enabled && !googleVerified ? `
    <a class="btn google-btn" id="googleLoginBtn" href="/api/auth/google/start">
      <span class="google-icon">G</span> ${t("continue_with_google")}
    </a>
    <p class="muted center" style="font-size:12px">${t("google_domain_note").replace("{domain}", cfg.hosted_domain)}</p>
  ` : "";

  const verifiedNote = googleVerified
    ? `<div class="verified-notice">✓ ${t("google_verified_note")}</div>`
    : "";

  const divider = cfg.google_enabled && cfg.dev_login_enabled && !googleVerified
    ? `<div class="or-divider"><span>${t("or_divider")}</span></div>`
    : "";

  const showRolePicker = googleVerified || cfg.dev_login_enabled;
  const roleSection = showRolePicker ? `
    <label>${t("choose_role")}</label>
    <div class="role-grid" id="roleGrid">
      ${roles.map((r) => `<div class="role-option" data-role="${r.id}">${t(r.label)}</div>`).join("")}
    </div>
    <button class="btn" id="loginBtn" disabled>${t("continue")}</button>
    ${!googleVerified && cfg.google_enabled ? `<p class="muted center" style="font-size:11px">${t("dev_login_note")}</p>` : ""}
  ` : "";

  const html = `
    <div class="card">
      <h2>${googleVerified ? t("choose_role") : t("welcome_title")}</h2>
      <p class="muted">${googleVerified ? t("google_verified_body") : t("welcome_body")}</p>
      ${verifiedNote}
      ${googleSection}
      ${divider}
      ${roleSection}
    </div>
  `;
  shell(html, { showTabbar: false });

  if (errorCode) {
    toast(t(ERROR_MESSAGES[errorCode] || "error_generic"));
  }

  const grid = document.getElementById("roleGrid");
  if (grid) {
    grid.addEventListener("click", (e) => {
      const opt = e.target.closest(".role-option");
      if (!opt) return;
      document.querySelectorAll(".role-option").forEach((el) => el.classList.remove("selected"));
      opt.classList.add("selected");
      selected = opt.dataset.role;
      document.getElementById("loginBtn").disabled = false;
    });
  }

  document.getElementById("loginBtn")?.addEventListener("click", async () => {
    if (!selected) return;
    try {
      const endpoint = googleVerified ? "/auth/google/complete" : "/auth/dev-login";
      const res = await api.post(endpoint, { role_group: selected, lang_pref: state.lang });
      state.session = { authenticated: true, role_group: res.role_group, lang_pref: res.lang_pref };
      go("#/");
    } catch (e) {
      toast(e.message || t("error_generic"));
    }
  });
}

// ---------- Submit ----------

function viewSubmit() {
  if (!requireLogin()) return;

  const categories = ["spaces", "teaching", "services", "digital", "campus_life", "other"];
  let category = null;

  const html = `
    <div class="card">
      <h2>${t("submit_title")}</h2>
      <label>${t("submit_choose_category")}</label>
      <div class="category-grid" id="catGrid">
        ${categories.map((c) => `<div class="cat-option" data-cat="${c}">${categoryLabel(c)}</div>`).join("")}
      </div>

      <label>${t("submit_text_label")}</label>
      <textarea id="rawText" rows="5" maxlength="1000" placeholder="${t("submit_text_placeholder")}"></textarea>
      <div class="char-count"><span id="charCount">0</span>/1000</div>

      <label>${t("submit_context_label")}</label>
      <textarea id="contextText" rows="2" placeholder="${t("submit_context_placeholder")}"></textarea>

      <button class="btn mt" id="submitBtn" disabled>${t("submit_button")}</button>
    </div>
  `;
  shell(html, { activeTab: "submit" });

  const grid = document.getElementById("catGrid");
  const rawText = document.getElementById("rawText");
  const submitBtn = document.getElementById("submitBtn");

  function validate() {
    submitBtn.disabled = !(category && rawText.value.trim().length >= 5);
  }

  grid.addEventListener("click", (e) => {
    const opt = e.target.closest(".cat-option");
    if (!opt) return;
    document.querySelectorAll(".cat-option").forEach((el) => el.classList.remove("selected"));
    opt.classList.add("selected");
    category = opt.dataset.cat;
    validate();
  });

  rawText.addEventListener("input", () => {
    document.getElementById("charCount").textContent = rawText.value.length;
    validate();
  });

  submitBtn.addEventListener("click", async () => {
    submitBtn.disabled = true;
    submitBtn.textContent = t("submitting");
    try {
      const res = await api.post("/submissions", {
        category,
        raw_text: rawText.value.trim(),
        context_text: document.getElementById("contextText").value.trim() || undefined,
        lang: state.lang,
      });
      state.cache.mine = null;
      state.cache.feed = null;
      renderSubmitSuccess(res);
    } catch (e) {
      toast(e.message || t("error_generic"));
      submitBtn.disabled = false;
      submitBtn.textContent = t("submit_button");
    }
  });
}

function renderSubmitSuccess(res) {
  const flagged = res.moderation_flagged
    ? `<div class="flagged-notice">${t("flagged_notice")}</div>`
    : "";
  const html = `
    <div class="card center">
      <h2>${t("submit_success_title")}</h2>
      <p class="muted">${t("submit_success_body")}</p>
      ${flagged}
      <p class="muted"><strong>${t("sla_deadline")}:</strong> ${fmtDate(res.sla_deadline)}</p>
      <p class="muted">${t("community_count")}: <strong>${res.community_count_in_category}</strong></p>
      <button class="btn mt" id="toMine">${t("view_my_submissions")}</button>
      <button class="btn secondary mt" id="toHome">${t("back_home")}</button>
    </div>
  `;
  shell(html, { activeTab: "submit" });
  document.getElementById("toMine").addEventListener("click", () => go("#/mine"));
  document.getElementById("toHome").addEventListener("click", () => go("#/"));
}

// ---------- My submissions ----------

async function viewMine() {
  if (!requireLogin()) return;
  shell(`<div class="spinner"></div>`, { activeTab: "mine" });

  let data;
  try {
    data = await api.get("/submissions/mine");
  } catch (e) {
    shell(`<div class="error-box">${t("error_generic")}</div>`, { activeTab: "mine" });
    return;
  }

  const items = data.submissions;
  const body = items.length === 0
    ? `<p class="muted center">${t("no_submissions")}</p>`
    : items.map((s) => `
      <div class="sub-item">
        <span class="cat-tag">${categoryLabel(s.category)}</span>
        <div class="sub-item-header">
          <span class="badge ${s.status}">${statusLabel(s.status)}</span>
          <span class="muted" style="font-size:12px">${fmtDate(s.created_at)}</span>
        </div>
        <div class="sub-text">${escapeHtml(s.cleaned_text)}</div>
        ${s.flagged ? `<div class="flagged-notice">${t("flagged_notice")}</div>` : ""}
        <div class="muted" style="font-size:12.5px">
          ${s.responsible_team ? `${t("responsible_team")}: ${escapeHtml(s.responsible_team)} · ` : ""}
          ${s.agreement_count} ${t("agreements")}
          ${s.sla_deadline ? ` · ${t("sla_deadline")}: ${fmtDate(s.sla_deadline)}` : ""}
        </div>
        ${s.response ? `<div class="response-box"><div class="label">${t("official_response")}</div>${escapeHtml(s.response.text)}</div>` : ""}
      </div>
    `).join("");

  shell(`<div class="card"><h2>${t("my_submissions_title")}</h2>${body}</div>`, { activeTab: "mine" });
}

// ---------- Community feed ----------

async function viewFeed(sort = "recent", category = "") {
  shell(`<div class="spinner"></div>`, { activeTab: "feed" });

  let data;
  try {
    const qs = new URLSearchParams({ sort });
    if (category) qs.set("category", category);
    data = await api.get(`/feed?${qs.toString()}`);
  } catch (e) {
    shell(`<div class="error-box">${t("error_generic")}</div>`, { activeTab: "feed" });
    return;
  }

  const cats = [
    { id: "", label: t("filter_all") },
    { id: "spaces", label: categoryLabel("spaces") },
    { id: "teaching", label: categoryLabel("teaching") },
    { id: "services", label: categoryLabel("services") },
    { id: "digital", label: categoryLabel("digital") },
    { id: "campus_life", label: categoryLabel("campus_life") },
    { id: "other", label: categoryLabel("other") },
  ];

  const filterRow = `<div class="filter-row">
    ${cats.map((c) => `<div class="filter-chip ${category === c.id ? "active" : ""}" data-cat="${c.id}">${c.label}</div>`).join("")}
  </div>`;

  const sortRow = `<div class="filter-row">
    <div class="filter-chip ${sort === "recent" ? "active" : ""}" data-sort="recent">${t("sort_recent")}</div>
    <div class="filter-chip ${sort === "agreed" ? "active" : ""}" data-sort="agreed">${t("sort_agreed")}</div>
  </div>`;

  const items = data.items.map((item) => `
    <div class="feed-item" data-id="${item.id}">
      <span class="cat-tag">${categoryLabel(item.category)}</span>
      <div class="feed-item-header">
        <span class="badge ${item.status}">${statusLabel(item.status)}</span>
        <span class="muted" style="font-size:12px">${fmtDate(item.created_at)}</span>
      </div>
      <div class="feed-text">${escapeHtml(item.text)}</div>
      <div class="agree-row">
        <span class="muted" style="font-size:13px">${item.agreement_count} ${t("agreements")}</span>
        <button class="agree-btn ${item.my_agreement ? "active" : ""}" data-id="${item.id}">
          ${item.my_agreement ? t("agreed_button") : t("agree_button")}
        </button>
      </div>
    </div>
  `).join("");

  const html = `
    <div class="card">
      <h2>${t("feed_title")}</h2>
      ${filterRow}
      ${sortRow}
      ${data.items.length === 0 ? `<p class="muted center">${t("no_submissions")}</p>` : items}
    </div>
  `;
  shell(html, { activeTab: "feed" });

  document.querySelectorAll(".filter-chip[data-cat]").forEach((el) =>
    el.addEventListener("click", () => viewFeed(sort, el.dataset.cat)));
  document.querySelectorAll(".filter-chip[data-sort]").forEach((el) =>
    el.addEventListener("click", () => viewFeed(el.dataset.sort, category)));

  document.querySelectorAll(".agree-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!requireLogin()) return;
      btn.disabled = true;
      try {
        await api.post(`/feed/${btn.dataset.id}/agree`);
        viewFeed(sort, category);
      } catch (e) {
        toast(e.message || t("cannot_agree_own"));
        btn.disabled = false;
      }
    });
  });
}

// ---------- For You (recommendations) ----------

async function viewForYou() {
  if (!requireLogin()) return;
  shell(`<div class="spinner"></div>`, { activeTab: "foryou" });

  let data;
  try {
    data = await api.get("/recommendations");
  } catch (e) {
    shell(`<div class="error-box">${t("error_generic")}</div>`, { activeTab: "foryou" });
    return;
  }

  const body = data.recommendations.length === 0
    ? `<p class="muted center">${data.message || t("foryou_empty")}</p>`
    : data.recommendations.map((r) => `
      <div class="opp-item" data-id="${r.opportunity.id}">
        <span class="cat-tag">${categoryLabel(r.opportunity.category)}</span>
        <div class="opp-title">${escapeHtml(r.opportunity.title)}</div>
        <div class="opp-meta">${escapeHtml(r.opportunity.organiser || "")} · ${escapeHtml(r.opportunity.location || "")}${r.opportunity.estimated_time_minutes ? ` · ${r.opportunity.estimated_time_minutes} ${t("opportunity_time")}` : ""}</div>
        <p class="muted" style="font-size:13.5px">${escapeHtml(r.opportunity.description)}</p>
        <div class="opp-reason">${escapeHtml(r.reason)}</div>
        <div class="relevance-bar"><div class="relevance-fill" style="width:${Math.round(r.relevance_score * 100)}%"></div></div>
        <a class="btn small opp-link" href="${r.opportunity.url || "#"}" target="_blank" rel="noopener" data-id="${r.opportunity.id}">${t("opportunity_cta")}</a>
      </div>
    `).join("");

  const html = `
    <div class="card">
      <h2>${t("foryou_title")}</h2>
      <p class="muted">${t("foryou_body")}</p>
      <div class="mt">${body}</div>
    </div>
  `;
  shell(html, { activeTab: "foryou" });

  document.querySelectorAll(".opp-link").forEach((a) => {
    a.addEventListener("click", () => {
      api.post(`/recommendations/${a.dataset.id}/click`).catch(() => {});
    });
  });
}

// ---------- Admin login ----------

function viewAdminLogin() {
  const html = `
    <div class="card">
      <h2>${t("admin_login_title")}</h2>
      <label>${t("admin_email")}</label>
      <input type="email" id="adminEmail" placeholder="admin@deusto.es" />
      <label>${t("admin_password")}</label>
      <input type="password" id="adminPassword" />
      <button class="btn mt" id="adminLoginBtn">${t("admin_login_button")}</button>
    </div>
  `;
  shell(html, { showTabbar: false });

  document.getElementById("adminLoginBtn").addEventListener("click", async () => {
    const email = document.getElementById("adminEmail").value.trim();
    const password = document.getElementById("adminPassword").value;
    try {
      const res = await api.post("/auth/admin/login", { email, password });
      state.admin = { authenticated: true, ...res };
      go("#/admin");
    } catch (e) {
      toast(e.message || t("error_generic"));
    }
  });
}

// ---------- Admin dashboard ----------

async function viewAdminDashboard() {
  if (!state.admin || !state.admin.authenticated) {
    go("#/admin/login");
    return;
  }
  shell(`<div class="spinner"></div>`, { showTabbar: false });

  let dashboard, subsData;
  try {
    [dashboard, subsData] = await Promise.all([
      api.get("/admin/dashboard"),
      api.get("/admin/submissions?limit=25"),
    ]);
  } catch (e) {
    shell(`<div class="error-box">${t("error_generic")}</div>`, { showTabbar: false });
    return;
  }

  const html = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <h2>${t("admin_dashboard_title")}</h2>
        <button class="icon-btn" id="adminLogoutBtn">${t("admin_logout")}</button>
      </div>
      <p class="muted">${escapeHtml(state.admin.display_name)} · ${escapeHtml(state.admin.team)}</p>
      <div class="admin-grid">
        <div class="stat-box"><div class="num">${dashboard.pending_submissions}</div><div class="label">${t("admin_pending")}</div></div>
        <div class="stat-box"><div class="num">${dashboard.overdue_submissions}</div><div class="label">${t("admin_overdue")}</div></div>
        <div class="stat-box"><div class="num">${dashboard.my_team_queue}</div><div class="label">${t("admin_my_queue")}</div></div>
        <div class="stat-box"><div class="num">${dashboard.sla_compliance_today_pct}%</div><div class="label">${t("admin_sla_today")}</div></div>
      </div>
      ${dashboard.top_themes_this_week.length ? `<p class="muted"><strong>${t("admin_top_themes")}:</strong> ${dashboard.top_themes_this_week.join(", ")}</p>` : ""}
    </div>

    <div class="card">
      <h2>${t("admin_submissions_title")}</h2>
      <div id="adminSubList"></div>
    </div>
  `;
  shell(html, { showTabbar: false });

  document.getElementById("adminLogoutBtn").addEventListener("click", async () => {
    await api.post("/auth/admin/logout");
    state.admin = null;
    go("#/admin/login");
  });

  renderAdminSubList(subsData.submissions);
}

function renderAdminSubList(submissions) {
  const container = document.getElementById("adminSubList");
  if (submissions.length === 0) {
    container.innerHTML = `<p class="muted center">${t("no_submissions")}</p>`;
    return;
  }
  container.innerHTML = submissions.map((s) => `
    <div class="sub-item" data-id="${s.id}">
      <span class="cat-tag">${categoryLabel(s.category)}</span>
      ${s.ai_urgency ? `<span class="badge urgency-${s.ai_urgency}">${s.ai_urgency}</span>` : ""}
      <div class="sub-item-header">
        <span class="badge ${s.status || "received"}">${statusLabel(s.status || "received")}</span>
        <span class="muted" style="font-size:12px">${fmtDate(s.created_at)}</span>
      </div>
      <div class="sub-text">${escapeHtml(s.ai_cleaned_text || s.raw_text)}</div>
      ${s.moderation_flagged ? `<div class="flagged-notice">⚑ ${escapeHtml(s.moderation_reason || "flagged")}</div>` : ""}
      <div class="muted" style="font-size:12.5px">
        ${s.responsible_team ? `${t("responsible_team")}: ${escapeHtml(s.responsible_team)} · ` : ""}
        ${s.agreement_count} ${t("agreements")}
      </div>

      <div class="admin-editor" id="editor-${s.id}" style="display:none; margin-top:10px">
        <label>${t("admin_status_label")}</label>
        <select class="statusSelect" data-id="${s.id}">
          ${["received","routed","in_review","responded","resolved","closed"].map((st) =>
            `<option value="${st}" ${st === s.status ? "selected" : ""}>${statusLabel(st)}</option>`).join("")}
        </select>
        <label>${t("admin_team_label")}</label>
        <input type="text" class="teamInput" data-id="${s.id}" value="${escapeHtml(s.responsible_team || "")}" />
        <button class="btn secondary small mt saveStatusBtn" data-id="${s.id}">${t("admin_save")}</button>

        <label class="mt">${t("admin_respond")}</label>
        <button class="btn ghost small draftBtn" data-id="${s.id}">${t("admin_draft_ai")}</button>
        <textarea class="draft-area" id="draft-${s.id}" data-original="" data-id="${s.id}" placeholder=""></textarea>
        <p class="muted" style="font-size:12px" id="editHint-${s.id}"></p>
        <button class="btn mt sendResponseBtn" data-id="${s.id}" disabled>${t("admin_send_response")}</button>
      </div>
      <button class="btn ghost small mt toggleEditorBtn" data-id="${s.id}">${t("admin_respond")} / ${t("admin_status_label")}</button>
    </div>
  `).join("");

  container.querySelectorAll(".toggleEditorBtn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const el = document.getElementById(`editor-${btn.dataset.id}`);
      el.style.display = el.style.display === "none" ? "block" : "none";
    });
  });

  container.querySelectorAll(".saveStatusBtn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      const status = container.querySelector(`.statusSelect[data-id="${id}"]`).value;
      const team = container.querySelector(`.teamInput[data-id="${id}"]`).value;
      try {
        await api.patch(`/admin/submissions/${id}`, { status, responsible_team: team });
        toast("OK");
      } catch (e) {
        toast(e.message || t("error_generic"));
      }
    });
  });

  container.querySelectorAll(".draftBtn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      btn.disabled = true;
      try {
        const res = await api.post(`/admin/submissions/${id}/draft`, { action_status: "investigating", known_context: "" });
        const textarea = document.getElementById(`draft-${id}`);
        textarea.value = res.draft;
        textarea.dataset.original = res.draft;
        document.getElementById(`editHint-${id}`).textContent = t("admin_draft_editing_required");
        const sendBtn = container.querySelector(`.sendResponseBtn[data-id="${id}"]`);
        sendBtn.disabled = true;
        textarea.oninput = () => {
          sendBtn.disabled = textarea.value.trim() === textarea.dataset.original.trim() || textarea.value.trim().length < 10;
        };
      } catch (e) {
        toast(e.message || t("error_generic"));
      } finally {
        btn.disabled = false;
      }
    });
  });

  container.querySelectorAll(".draft-area").forEach((textarea) => {
    // Manual responses (no AI draft) are allowed to send once >=10 chars.
    textarea.addEventListener("input", () => {
      const id = textarea.dataset.id;
      const sendBtn = container.querySelector(`.sendResponseBtn[data-id="${id}"]`);
      if (!textarea.dataset.original) {
        sendBtn.disabled = textarea.value.trim().length < 10;
      }
    });
  });

  container.querySelectorAll(".sendResponseBtn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      const textarea = document.getElementById(`draft-${id}`);
      const original = textarea.dataset.original;
      const wasAiDraft = Boolean(original);
      let editedPct = null;
      if (wasAiDraft) {
        editedPct = levenshteinPct(original, textarea.value);
      }
      try {
        await api.post(`/admin/submissions/${id}/respond`, {
          response_text: textarea.value.trim(),
          ai_draft_used: wasAiDraft,
          ai_draft_edited_pct: editedPct,
          new_status: "responded",
        });
        toast("OK");
        viewAdminDashboard();
      } catch (e) {
        toast(e.message || t("error_generic"));
      }
    });
  });
}

function levenshteinPct(a, b) {
  if (a === b) return 0;
  const la = a.length, lb = b.length;
  if (la === 0 || lb === 0) return 1;
  const dp = Array.from({ length: la + 1 }, (_, i) => [i, ...Array(lb).fill(0)]);
  for (let j = 0; j <= lb; j++) dp[0][j] = j;
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return Math.min(1, dp[la][lb] / Math.max(la, lb));
}

// ---------- Service worker ----------

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
