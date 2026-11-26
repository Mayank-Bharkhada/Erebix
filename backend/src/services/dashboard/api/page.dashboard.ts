// DASHBOARD — dependency-free operator UI with tabbed navigation.
// It uses the same HTTP API as any other client; no separate business logic.

export const dashboardHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Erebix dashboard</title>
<link rel="stylesheet" href="/dashboard/app.css">
<script src="/dashboard/app.js" defer></script>
</head>
<body>
<header class="topbar">
  <div class="brand"><span class="brand-mark">E</span><strong>Erebix</strong></div>
  <span id="identity" class="identity">Not signed in</span>
  <label class="org-picker">Organization <select id="org-select"></select></label>
  <span id="role" class="role-badge" hidden></span>
  <button id="signout" type="button" hidden>Sign out</button>
</header>
<main>
  <section id="auth-panel" class="card auth-card">
    <h1>Sign in to Erebix</h1>
    <p class="muted">Use the account configured in your local environment.</p>
    <form id="signin-form">
      <label>Email <input name="email" type="email" required autocomplete="username"></label>
      <label>Password <input name="password" type="password" required autocomplete="current-password"></label>
      <button type="submit" class="primary">Sign in</button>
    </form>
    <p id="status" class="status" aria-live="polite"></p>
  </section>

  <section id="workspace" hidden>
    <div id="toast" class="toast" role="alert" aria-live="polite" hidden>
      <span id="toast-text"></span>
      <button id="toast-close" type="button" aria-label="Dismiss message">×</button>
    </div>

    <nav class="tabs" role="tablist" aria-label="Dashboard sections">
      <button id="tab-overview" type="button" class="tab active" data-tab="overview" role="tab" aria-controls="panel-overview" aria-selected="true">Overview</button>
      <button id="tab-automations" type="button" class="tab" data-tab="automations" role="tab" aria-controls="panel-automations" aria-selected="false">Automations</button>
      <button id="tab-runs" type="button" class="tab" data-tab="runs" role="tab" aria-controls="panel-runs" aria-selected="false">Runs</button>
      <button id="tab-schedules" type="button" class="tab" data-tab="schedules" role="tab" aria-controls="panel-schedules" aria-selected="false">Schedules</button>
      <button id="tab-inbox" type="button" class="tab" data-tab="inbox" role="tab" aria-controls="panel-inbox" aria-selected="false">Inbox <span id="inbox-badge" class="badge-count" hidden></span></button>
      <button id="tab-members" type="button" class="tab" data-tab="members" role="tab" aria-controls="panel-members" aria-selected="false">Members</button>
    </nav>

    <section class="tab-panel" id="panel-overview" role="tabpanel" aria-labelledby="tab-overview">
      <div class="page-head">
        <div><h1>Overview</h1><p id="overview-sub" class="muted">Your workspace at a glance.</p></div>
        <button id="goto-runs" type="button" class="primary">Open runs</button>
      </div>
      <div id="usage-cards" class="kpi-row"></div>
      <div class="grid-2">
        <div class="card">
          <h2>Quota meters</h2>
          <div id="quota-meters"></div>
        </div>
        <div class="card">
          <h2>Runs by status</h2>
          <div id="runs-by-status" class="chips"></div>
        </div>
      </div>
      <div class="card">
        <h2>Recent runs</h2>
        <div id="recent-runs" class="list"></div>
      </div>
    </section>

    <section class="tab-panel" id="panel-automations" role="tabpanel" aria-labelledby="tab-automations" hidden>
      <div class="page-head"><div><h1>Automations</h1><p class="muted">Saved recipes you can run on demand or on a schedule.</p></div></div>
      <div class="grid-2">
        <div class="card">
          <h2>New automation</h2>
          <form id="automation-form">
            <label>Name <input name="name" required placeholder="Example check"></label>
            <label>Description <input name="description" placeholder="Optional"></label>
            <label>Instructions <textarea name="instructions" required placeholder="Open example.com and report the page title"></textarea></label>
            <label>Workflow steps (JSON) <textarea name="workflow">{"steps":[{"node":"browser","action":"navigate","params":{"url":"https://example.com"}}]}</textarea></label>
            <p class="hint">Allowed steps: browser → navigate|click|fill (url/selector/value), scraper → extract, search → query, auth → login, notify → log. Accepts an array or {"steps":[...]}.</p>
            <button type="submit" class="primary">Create automation</button>
          </form>
        </div>
        <div class="card">
          <h2>Your automations</h2>
          <div id="automations" class="card-grid"></div>
        </div>
      </div>
    </section>

    <section class="tab-panel" id="panel-runs" role="tabpanel" aria-labelledby="tab-runs" hidden>
      <div class="page-head">
        <div><h1>Runs</h1><p class="muted">Create, start, and inspect automation runs.</p></div>
        <div class="toolbar">
          <label>Status <select id="run-filter">
            <option value="all">All</option>
            <option value="queued">Queued</option>
            <option value="planning">Planning</option>
            <option value="executing">Executing</option>
            <option value="completed">Completed</option>
            <option value="partial">Partial</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
            <option value="waiting_for_user">Waiting for user</option>
          </select></label>
          <button id="refresh-runs" type="button">Refresh</button>
        </div>
      </div>
      <div id="runs" class="list"></div>
    </section>

    <section class="tab-panel" id="panel-schedules" role="tabpanel" aria-labelledby="tab-schedules" hidden>
      <div class="page-head"><div><h1>Schedules</h1><p class="muted">Run an automation automatically on an interval.</p></div></div>
      <div class="grid-2">
        <div class="card">
          <h2>New schedule</h2>
          <form id="schedule-form">
            <label>Automation <select name="automationId" id="schedule-automation"><option value="">Select an automation</option></select></label>
            <label>Name <input name="name" required placeholder="Every minute"></label>
            <label>Interval (ms) <input name="everyMs" type="number" min="1000" step="1000" value="60000"></label>
            <label>Monitoring condition (JSON, optional) <textarea name="condition" placeholder='{"field":"status","operator":"changed"}'></textarea></label>
            <p class="hint">A schedule needs at least one automation. Create one in the Automations tab first.</p>
            <button type="submit" class="primary">Create schedule</button>
          </form>
        </div>
        <div class="card">
          <h2>Active schedules</h2>
          <div id="schedules" class="list"></div>
        </div>
      </div>
    </section>

    <section class="tab-panel" id="panel-inbox" role="tabpanel" aria-labelledby="tab-inbox" hidden>
      <div class="page-head">
        <div><h1>Inbox</h1><p class="muted">Notifications from runs and schedules.</p></div>
        <button id="refresh-notifications" type="button">Refresh</button>
      </div>
      <div id="notifications" class="list"></div>
    </section>

    <section class="tab-panel" id="panel-members" role="tabpanel" aria-labelledby="tab-members" hidden>
      <div class="page-head"><div><h1>Members</h1><p class="muted">People who belong to this organization.</p></div></div>
      <div class="grid-2">
        <div class="card">
          <h2>Add member</h2>
          <form id="member-form">
            <label>User ID <input name="userId" required placeholder="24-character user id"></label>
            <label>Role <select name="role"><option>member</option><option>admin</option><option>viewer</option></select></label>
            <button type="submit" class="primary">Add member</button>
          </form>
        </div>
        <div class="card">
          <h2>Organization members</h2>
          <div id="members" class="list"></div>
        </div>
      </div>
    </section>

    <aside id="run-detail" class="detail-panel" role="dialog" aria-modal="true" aria-label="Run details" hidden>
      <div class="detail-head">
        <h2>Run details</h2>
        <button id="run-detail-close" type="button" aria-label="Close run details">×</button>
      </div>
      <div id="run-detail-body"></div>
    </aside>
  </section>
</main>
</body>
</html>`;

export const dashboardCss = `:root{--page:#f5f7fa;--surface:#fff;--ink:#1b2430;--muted:#5f6b7a;--line:#dce3eb;--accent:#257de0;--accent-strong:#1657a8;--track:#84b9f3;--good:#0aac23;--warn:#fbb315;--critical:#dc3c3d;--neutral:#8b95a3;--good-bg:#e8f8ec;--warn-bg:#fff5dc;--critical-bg:#fdeaea;--neutral-bg:#eef1f5}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:var(--page);line-height:1.5}
h1,h2,h3{margin:0 0 .5rem;line-height:1.25}h1{font-size:1.5rem}h2{font-size:1.05rem}h3{font-size:.95rem}
p{margin:.35rem 0}.muted{color:var(--muted)}.mono{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.82rem}
.topbar{position:sticky;top:0;z-index:20;display:flex;gap:1rem;align-items:center;padding:.75rem 1.5rem;background:#16202b;color:#fff;box-shadow:0 1px 4px #0002}
.brand{display:flex;align-items:center;gap:.5rem;font-size:1.05rem}.brand-mark{display:grid;place-items:center;width:1.7rem;height:1.7rem;border-radius:.45rem;background:var(--accent);font-weight:700}
.identity{margin-left:auto;color:#dbe5ef;font-size:.9rem}.org-picker{display:flex;align-items:center;gap:.4rem;color:#dbe5ef;font-size:.85rem}
.org-picker select{max-width:14rem}.topbar button{background:#2d3a48;color:#fff}
main{max-width:1180px;margin:0 auto;padding:1.25rem 1.25rem 4rem}
.card{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:1.1rem;box-shadow:0 1px 2px #1b243008}
.auth-card{max-width:26rem;margin:4rem auto}.auth-card h1{margin-bottom:.25rem}
form label{display:block;margin:.7rem 0;font-size:.85rem;font-weight:600;color:#344154}
input,textarea,select{display:block;width:100%;margin-top:.25rem;padding:.5rem .65rem;border:1px solid var(--line);border-radius:7px;background:#fff;color:var(--ink);font:inherit}
textarea{min-height:5.5rem;resize:vertical;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.82rem}
input:focus,textarea:focus,select:focus,button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
button{border:1px solid var(--line);border-radius:7px;background:#fff;color:var(--ink);padding:.45rem .8rem;font:inherit;font-size:.85rem;cursor:pointer}
button:hover{border-color:var(--accent)}button.primary{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600}
button.primary:hover{background:var(--accent-strong)}button.small{padding:.3rem .6rem;font-size:.78rem}button.danger{color:var(--critical);border-color:#f2c7c7}
button.link{border:0;background:none;color:var(--accent);padding:.1rem .25rem;text-decoration:underline}
.hint{font-size:.78rem;color:var(--muted)}
.status{min-height:1.2rem;color:var(--muted);font-size:.85rem}
.tabs{display:flex;flex-wrap:wrap;gap:.25rem;margin:0 0 1.1rem;border-bottom:1px solid var(--line)}
.tab{border:0;border-bottom:3px solid transparent;border-radius:0;background:none;padding:.65rem .9rem;color:var(--muted);font-weight:600}
.tab.active{color:var(--accent-strong);border-bottom-color:var(--accent)}
.badge-count{display:inline-grid;place-items:center;min-width:1.2rem;height:1.2rem;margin-left:.3rem;padding:0 .3rem;border-radius:1rem;background:var(--critical);color:#fff;font-size:.7rem}
.page-head{display:flex;gap:1rem;align-items:flex-start;justify-content:space-between;margin-bottom:1rem;flex-wrap:wrap}
.toolbar{display:flex;gap:.6rem;align-items:end;flex-wrap:wrap}.toolbar label{font-size:.8rem;font-weight:600;margin:0}.toolbar select{margin-top:.2rem}
.kpi-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:.9rem;margin-bottom:1rem}
.kpi{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:1rem}.kpi-label{font-size:.78rem;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.kpi-value{font-size:1.8rem;font-weight:700;line-height:1.2;margin:.2rem 0}.kpi-sub{font-size:.8rem;color:var(--muted)}
.grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(19rem,1fr));gap:1rem;margin-bottom:1rem}
.meter-row{margin:.9rem 0}.meter-head{display:flex;justify-content:space-between;font-size:.85rem;margin-bottom:.25rem}.meter{width:100%;height:.65rem;accent-color:var(--accent)}
.chips{display:flex;flex-wrap:wrap;gap:.4rem}.pill{display:inline-flex;align-items:center;gap:.3rem;padding:.15rem .55rem;border-radius:1rem;font-size:.75rem;font-weight:600;white-space:nowrap}
.pill::before{content:"●";font-size:.65rem}.pill-good{background:var(--good-bg);color:#12662a}.pill-warn{background:var(--warn-bg);color:#8a5b00}
.pill-critical{background:var(--critical-bg);color:#a32626}.pill-neutral{background:var(--neutral-bg);color:#4b5665}
.role-badge{padding:.15rem .55rem;border-radius:1rem;background:#e7eefb;color:#1c4d91;font-size:.75rem;font-weight:600}
.list{display:grid;gap:.7rem}.card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(16rem,1fr));gap:.7rem}
.item-card{border:1px solid var(--line);border-radius:10px;padding:.85rem;background:#fcfdfe}.item-card.unread{border-left:4px solid var(--accent)}
.item-head{display:flex;gap:.5rem;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:.3rem}
.actions{display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.6rem}.recent-row{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;padding:.4rem 0;border-bottom:1px solid var(--line)}
.recent-row:last-child{border-bottom:0}.error-text{color:var(--critical);font-size:.82rem;word-break:break-word}
.toast{position:fixed;right:1.25rem;bottom:1.25rem;z-index:40;max-width:26rem;display:flex;gap:.75rem;align-items:flex-start;padding:.75rem 1rem;border-radius:9px;background:#1e2b3a;color:#fff;box-shadow:0 8px 24px #0003;font-size:.85rem}
.toast-error{background:#8f2323}.toast button{margin-left:auto;background:none;border:0;color:inherit;font-size:1.1rem;padding:0 .2rem}
.detail-panel{position:fixed;top:0;right:0;bottom:0;z-index:30;width:min(42rem,100%);overflow:auto;background:var(--surface);border-left:1px solid var(--line);box-shadow:-8px 0 28px #1b243022;padding:1.25rem}
.detail-head{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line);padding-bottom:.7rem;margin-bottom:1rem}
.detail-head button{font-size:1.2rem}.detail-summary{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem}
.meta-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(8rem,1fr));gap:.6rem;margin-bottom:1rem}
.meta{background:#f7f9fc;border-radius:8px;padding:.5rem}.meta-label{display:block;font-size:.72rem;color:var(--muted);text-transform:uppercase}
.data-table{width:100%;border-collapse:collapse;font-size:.82rem;margin-bottom:1rem}.data-table th,.data-table td{text-align:left;padding:.4rem .5rem;border-bottom:1px solid var(--line);vertical-align:top}
.evidence-item{border:1px solid var(--line);border-radius:8px;padding:.5rem .7rem;margin:.4rem 0}.evidence-item summary{cursor:pointer;font-weight:600;font-size:.85rem}
.evidence-thumb{display:block;max-width:100%;max-height:16rem;margin:.5rem 0;border:1px solid var(--line);border-radius:6px;background:#f7f9fc}
.code-block{white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.75rem;background:#f5f7fa;padding:.6rem;border-radius:6px;max-height:18rem;overflow:auto}
.result-text{background:#eef5ff;border-left:3px solid var(--accent);padding:.6rem .8rem;border-radius:0 6px 6px 0}
@media(max-width:760px){.topbar{flex-wrap:wrap;padding:.7rem 1rem}.identity{margin-left:0}.tabs{flex-wrap:nowrap;overflow-x:auto}.detail-panel{width:100%;border-left:0}.grid-2{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;

// Kept in a separate file so the default Helmet CSP (no inline scripts) applies.
export const dashboardJs = `"use strict";
const TOKEN_KEY = "erebix_token";
const $ = (id) => document.getElementById(id);
let token = localStorage.getItem(TOKEN_KEY) || "";
let automationsCache = [];
let runsCache = [];
let activeTab = "overview";
let pollTimer = null;

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}
function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
function shortId(id) { const s = String(id ?? ""); return s.length > 12 ? s.slice(0, 8) + "…" + s.slice(-4) : s; }
function fmtTime(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  const secs = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (secs < 60) return secs + "s ago";
  if (secs < 3600) return Math.floor(secs / 60) + "m ago";
  if (secs < 86400) return Math.floor(secs / 3600) + "h ago";
  return date.toLocaleString();
}
function statusKind(value) {
  const s = String(value ?? "").toLowerCase();
  if (["completed", "verified", "active", "succeeded", "read"].includes(s)) return "good";
  if (["failed", "unverified", "error", "inactive", "interrupted"].includes(s)) return "critical";
  if (["queued", "planning", "executing", "partial", "waiting_for_user", "planned", "running"].includes(s)) return "warn";
  return "neutral";
}
function pill(text, kind) { return el("span", "pill pill-" + (kind || statusKind(text)), text); }
function readableValue(value, limit = 4000) {
  let text;
  if (typeof value === "string") text = value;
  else { try { text = JSON.stringify(value, null, 2); } catch { text = String(value); } }
  if (text && text.length > limit) return text.slice(0, limit) + "\\n… truncated";
  return text ?? "";
}
function toast(message, kind) {
  const box = $("toast");
  if (!box) return;
  $("toast-text").textContent = message || "";
  box.className = "toast" + (kind === "error" ? " toast-error" : "");
  box.hidden = !message;
}
function showError(message) { toast(message, "error"); if (message) console.error(message); }
function setStatus(message) { const node = $("status"); if (node) node.textContent = message || ""; }
async function api(path, options = {}) {
  const headers = Object.assign({ "Content-Type": "application/json" }, options.headers || {});
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(path, Object.assign({}, options, { headers }));
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || ("HTTP " + response.status));
  return body.data || body;
}
async function safeLoad(label, fn) {
  try { return await fn(); }
  catch (e) { showError(label + ": " + e.message); return null; }
}

// Tab panels are toggled with the "hidden" attribute; no inline scripts are used.
function setActiveTab(name) {
  activeTab = name;
  document.querySelectorAll(".tab").forEach((tab) => {
    const on = tab.getAttribute("data-tab") === name;
    tab.classList.toggle("active", on);
    tab.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.hidden = panel.id !== "panel-" + name;
  });
  if (name !== "runs" && name !== "overview") closeDetail();
  startPolling();
}
function stopPolling() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }
function startPolling() {
  stopPolling();
  pollTimer = setInterval(() => {
    if (document.hidden || !token) return;
    if (activeTab === "runs") loadRuns().catch(() => undefined);
    if (activeTab === "inbox") loadNotifications().catch(() => undefined);
  }, 10000);
}

async function loadIdentity() {
  const me = await api("/api/auth/me");
  $("identity").textContent = me.user.email;
  $("overview-sub").textContent = "Signed in as " + me.user.email;
  $("auth-panel").hidden = true;
  $("signin-form").hidden = true;
  $("workspace").hidden = false;
  $("signout").hidden = false;
  $("role").hidden = false;
  $("role").textContent = me.activeOrganization.role;
  const select = $("org-select");
  clear(select);
  me.organizations.forEach((org) => {
    const option = el("option", "", org.name + " (" + org.role + ")");
    option.value = org.id || org.orgId;
    if (org.id === me.activeOrganization.id) option.selected = true;
    select.appendChild(option);
  });
}
function meter(label, value, max) {
  const row = el("div", "meter-row");
  const head = el("div", "meter-head");
  head.appendChild(el("span", "", label));
  head.appendChild(el("span", "muted", (value ?? 0) + " / " + (max ?? 0)));
  row.appendChild(head);
  const progress = document.createElement("progress");
  progress.className = "meter";
  progress.max = Number(max) || 1;
  progress.value = Math.min(Number(value) || 0, Number(max) || 1);
  row.appendChild(progress);
  return row;
}
async function loadUsage() {
  const usage = await api("/api/organizations/usage");
  const quotas = usage.quotas || {};
  const config = quotas.config || {};
  const tiles = $("usage-cards");
  clear(tiles);
  function tile(label, value, sub) {
    const box = el("div", "kpi");
    box.appendChild(el("div", "kpi-label", label));
    box.appendChild(el("div", "kpi-value", value));
    box.appendChild(el("div", "kpi-sub", sub));
    return box;
  }
  tiles.appendChild(tile("Active runs", quotas.activeRuns ?? "—", "of " + (config.maxConcurrentRuns ?? "—") + " concurrent"));
  tiles.appendChild(tile("Daily runs", quotas.dailyRuns ?? "—", "of " + (config.dailyRunLimit ?? "—") + " per day"));
  tiles.appendChild(tile("Quota status", quotas.available === false ? "Unavailable" : "Available", quotas.available === false ? "Redis could not be read" : "Live from Redis"));
  const meters = $("quota-meters");
  clear(meters);
  if (quotas.available === false) meters.appendChild(el("p", "muted", "Quota data unavailable — counts are not shown as zero."));
  else {
    meters.appendChild(meter("Concurrent runs", quotas.activeRuns, config.maxConcurrentRuns));
    meters.appendChild(meter("Daily runs", quotas.dailyRuns, config.dailyRunLimit));
  }
  const chips = $("runs-by-status");
  clear(chips);
  const byStatus = usage.runsByStatus || {};
  const keys = Object.keys(byStatus);
  if (!keys.length) chips.appendChild(el("span", "muted", "No runs recorded yet."));
  else keys.forEach((key) => chips.appendChild(pill(key + " · " + byStatus[key], statusKind(key))));
}
function populateScheduleSelect() {
  const select = $("schedule-automation");
  if (!select) return;
  const current = select.value;
  clear(select);
  const placeholder = el("option", "", "Select an automation");
  placeholder.value = "";
  select.appendChild(placeholder);
  automationsCache.forEach((a) => {
    const option = el("option", "", a.name + " (" + shortId(a._id) + ")");
    option.value = String(a._id);
    select.appendChild(option);
  });
  if (current && automationsCache.some((a) => String(a._id) === current)) select.value = current;
}
async function loadAutomations() {
  const data = await api("/api/automations");
  automationsCache = data.automations || [];
  const grid = $("automations");
  clear(grid);
  if (!automationsCache.length) {
    grid.appendChild(el("p", "muted", "No automations yet. Create one to get started."));
  } else {
    automationsCache.forEach((a) => {
      const card = el("article", "item-card");
      const head = el("div", "item-head");
      head.appendChild(el("h3", "", a.name || "Untitled"));
      head.appendChild(pill(a.status || "active", statusKind(a.status)));
      card.appendChild(head);
      if (a.description) card.appendChild(el("p", "muted", a.description));
      card.appendChild(el("p", "mono muted", shortId(a._id)));
      const button = el("button", "primary small", "Create run");
      button.type = "button";
      button.addEventListener("click", () => createRun(a));
      card.appendChild(button);
      grid.appendChild(card);
    });
  }
  populateScheduleSelect();
}
async function createRun(a) {
  try {
    await api("/api/automations/" + a._id + "/runs", { method: "POST", body: JSON.stringify({ trigger: "manual" }) });
    toast("Run created. Open the Runs tab to start it.");
    await loadRuns();
    await safeLoad("Inbox", loadNotifications);
    setActiveTab("runs");
  } catch (e) { showError("Create run failed: " + e.message); }
}
function automationName(id) {
  const found = automationsCache.find((a) => String(a._id) === String(id));
  return found ? found.name : shortId(id);
}
function runCard(run) {
  const card = el("article", "item-card");
  const head = el("div", "item-head");
  head.appendChild(pill(run.status || "queued", statusKind(run.status)));
  head.appendChild(el("span", "mono muted", shortId(run._id)));
  card.appendChild(head);
  card.appendChild(el("h3", "", automationName(run.automationId)));
  card.appendChild(el("p", "muted", (run.trigger || "manual") + " · " + fmtTime(run.createdAt)));
  if (run.error) card.appendChild(el("p", "error-text", readableValue(run.error, 180)));
  const actions = el("div", "actions");
  const details = el("button", "small", "Details");
  details.type = "button";
  details.addEventListener("click", () => showRun(run._id));
  actions.appendChild(details);
  const start = el("button", "small primary", "Start");
  start.type = "button";
  start.addEventListener("click", () => startRun(run._id));
  actions.appendChild(start);
  const cancel = el("button", "small danger", "Cancel");
  cancel.type = "button";
  cancel.addEventListener("click", () => cancelRun(run._id));
  actions.appendChild(cancel);
  card.appendChild(actions);
  return card;
}
function renderRuns(list) {
  const wrap = $("runs");
  clear(wrap);
  const filter = $("run-filter") ? $("run-filter").value : "all";
  const shown = filter === "all" ? list : list.filter((r) => r.status === filter);
  if (!shown.length) {
    wrap.appendChild(el("p", "muted", list.length ? "No runs match this status." : "No runs yet. Create one from the Automations tab."));
    return;
  }
  shown.forEach((run) => wrap.appendChild(runCard(run)));
}
function renderRecentRuns(list) {
  const wrap = $("recent-runs");
  clear(wrap);
  if (!list.length) { wrap.appendChild(el("p", "muted", "No runs yet.")); return; }
  list.slice(0, 5).forEach((run) => {
    const row = el("div", "recent-row");
    row.appendChild(pill(run.status || "queued", statusKind(run.status)));
    row.appendChild(el("span", "", automationName(run.automationId)));
    row.appendChild(el("span", "muted", fmtTime(run.createdAt)));
    const button = el("button", "link", "Details");
    button.type = "button";
    button.addEventListener("click", () => { setActiveTab("runs"); showRun(run._id); });
    row.appendChild(button);
    wrap.appendChild(row);
  });
}
async function loadRuns() {
  const data = await api("/api/automations/runs/all");
  runsCache = data.runs || [];
  renderRuns(runsCache);
  renderRecentRuns(runsCache);
}
async function startRun(id) {
  try {
    await api("/api/automations/runs/" + id + "/start", { method: "POST" });
    toast("Run started.");
    await loadRuns();
  } catch (e) { showError("Start failed: " + e.message); }
}
async function cancelRun(id) {
  try {
    await api("/api/automations/runs/" + id, { method: "DELETE" });
    toast("Run cancelled.");
    await loadRuns();
  } catch (e) { showError("Cancel failed: " + e.message); }
}
function closeDetail() {
  const panel = $("run-detail");
  if (panel) panel.hidden = true;
}
function renderRunDetail(detail) {
  const body = $("run-detail-body");
  clear(body);
  const run = detail.run || {};
  const result = detail.result || {};
  const summary = el("div", "detail-summary");
  summary.appendChild(pill(run.status || "unknown", statusKind(run.status)));
  summary.appendChild(pill("verification: " + (result.verification || "unverified"), statusKind(result.verification || "unverified")));
  body.appendChild(summary);
  const meta = el("div", "meta-grid");
  [["Run", shortId(run._id)], ["Trigger", run.trigger], ["Created", fmtTime(run.createdAt)], ["Started", fmtTime(run.startedAt)], ["Finished", fmtTime(run.finishedAt)]].forEach((pair) => {
    const box = el("div", "meta");
    box.appendChild(el("span", "meta-label", pair[0]));
    box.appendChild(el("span", "", pair[1] ?? "—"));
    meta.appendChild(box);
  });
  body.appendChild(meta);
  if (run.error) body.appendChild(el("p", "error-text", readableValue(run.error, 500)));
  body.appendChild(el("h3", "", "Steps"));
  const table = el("table", "data-table");
  const head = el("thead");
  const headRow = el("tr");
  ["#", "Node", "Action", "Status", "Error"].forEach((label) => headRow.appendChild(el("th", "", label)));
  head.appendChild(headRow);
  table.appendChild(head);
  const tbody = el("tbody");
  (detail.steps || []).forEach((step) => {
    const row = el("tr");
    row.appendChild(el("td", "", step.index));
    row.appendChild(el("td", "", step.node));
    row.appendChild(el("td", "", step.action));
    const statusCell = el("td");
    statusCell.appendChild(pill(step.status || "?", statusKind(step.status)));
    row.appendChild(statusCell);
    row.appendChild(el("td", "", readableValue(step.error || "", 120)));
    tbody.appendChild(row);
  });
  table.appendChild(tbody);
  body.appendChild(table);
  body.appendChild(el("h3", "", "Evidence"));
  const evidence = detail.evidence || [];
  if (!evidence.length) body.appendChild(el("p", "muted", "No evidence recorded."));
  evidence.forEach((item, index) => {
    const box = el("details", "evidence-item");
    box.appendChild(el("summary", "", (item.kind || "evidence") + " · " + fmtTime(item.createdAt)));
    if (item.kind === "screenshot" && item.data && item.data.bytes) {
      // Screenshot thumbs use loading="lazy" and validated data:image/png;base64, sources.
      const bytes = String(item.data.bytes);
      if (/^[A-Za-z0-9+/=\\s]+$/.test(bytes)) {
        const img = document.createElement("img");
        img.className = "evidence-thumb";
        img.setAttribute("loading", "lazy");
        img.alt = "Screenshot evidence " + (index + 1);
        img.src = "data:image/png;base64," + bytes;
        box.appendChild(img);
      } else {
        box.appendChild(el("p", "muted", "Screenshot data is not valid base64."));
      }
    } else {
      box.appendChild(el("pre", "code-block", readableValue(item.data, 3000)));
    }
    body.appendChild(box);
  });
  body.appendChild(el("h3", "", "Result"));
  if (typeof result.output === "string") {
    body.appendChild(el("p", "result-text", result.output));
  } else {
    const box = el("details", "evidence-item");
    box.appendChild(el("summary", "", "Result output"));
    box.appendChild(el("pre", "code-block", readableValue(result.output, 3000)));
    body.appendChild(box);
  }
  body.appendChild(el("h3", "", "Attempts"));
  (detail.attempts || []).forEach((attempt) => {
    body.appendChild(el("p", "muted", "Attempt " + attempt.attemptNumber + " · " + attempt.status + " · " + fmtTime(attempt.startedAt)));
  });
}
async function showRun(id) {
  try {
    const detail = await api("/api/automations/runs/" + id);
    renderRunDetail(detail);
    $("run-detail").hidden = false;
  } catch (e) { showError("Run details failed: " + e.message); }
}
async function loadSchedules() {
  const data = await api("/api/schedules");
  const wrap = $("schedules");
  clear(wrap);
  const list = data.schedules || [];
  if (!list.length) { wrap.appendChild(el("p", "muted", "No schedules yet.")); return; }
  list.forEach((schedule) => {
    const card = el("article", "item-card");
    const head = el("div", "item-head");
    head.appendChild(el("h3", "", schedule.name || "Unnamed schedule"));
    head.appendChild(pill(schedule.enabled ? "enabled" : "paused", schedule.enabled ? "good" : "neutral"));
    card.appendChild(head);
    card.appendChild(el("p", "muted", automationName(schedule.automationId)));
    card.appendChild(el("p", "mono muted", schedule.everyMs ? "Every " + (Number(schedule.everyMs) / 1000) + "s" : (schedule.cron ? "Cron " + schedule.cron : "No interval")));
    card.appendChild(el("p", "muted", "Next run: " + fmtTime(schedule.nextRunAt)));
    const actions = el("div", "actions");
    const toggle = el("button", "small", schedule.enabled ? "Pause" : "Resume");
    toggle.type = "button";
    toggle.addEventListener("click", () => toggleSchedule(schedule));
    actions.appendChild(toggle);
    const remove = el("button", "small danger", "Delete");
    remove.type = "button";
    remove.addEventListener("click", () => deleteSchedule(schedule._id));
    actions.appendChild(remove);
    card.appendChild(actions);
    wrap.appendChild(card);
  });
}
async function toggleSchedule(schedule) {
  try {
    await api("/api/schedules/" + schedule._id, { method: "PATCH", body: JSON.stringify({ enabled: !schedule.enabled }) });
    toast(schedule.enabled ? "Schedule paused." : "Schedule resumed.");
    await loadSchedules();
  } catch (e) { showError("Schedule update failed: " + e.message); }
}
async function deleteSchedule(id) {
  try {
    await api("/api/schedules/" + id, { method: "DELETE" });
    toast("Schedule deleted.");
    await loadSchedules();
  } catch (e) { showError("Schedule delete failed: " + e.message); }
}
function updateInboxBadge(count) {
  const badge = $("inbox-badge");
  if (!badge) return;
  badge.textContent = count > 0 ? String(count) : "";
  badge.hidden = count === 0;
}
async function loadNotifications() {
  const data = await api("/api/notifications");
  const wrap = $("notifications");
  clear(wrap);
  const list = data.notifications || [];
  updateInboxBadge(list.filter((n) => !n.read).length);
  if (!list.length) { wrap.appendChild(el("p", "muted", "Inbox is empty.")); return; }
  list.forEach((notification) => {
    const card = el("article", "item-card" + (notification.read ? "" : " unread"));
    const head = el("div", "item-head");
    head.appendChild(pill(notification.event || "notice", notification.read ? "neutral" : "warn"));
    head.appendChild(el("span", "muted", fmtTime(notification.createdAt)));
    card.appendChild(head);
    card.appendChild(el("h3", "", notification.title || "Notification"));
    if (notification.body) card.appendChild(el("p", "muted", notification.body));
    if (!notification.read) {
      const button = el("button", "small", "Mark read");
      button.type = "button";
      button.addEventListener("click", async () => {
        try {
          await api("/api/notifications/" + notification._id + "/read", { method: "POST" });
          await loadNotifications();
        } catch (e) { showError("Mark read failed: " + e.message); }
      });
      card.appendChild(button);
    }
    wrap.appendChild(card);
  });
}
async function loadMembers() {
  const data = await api("/api/organizations/members");
  const wrap = $("members");
  clear(wrap);
  const list = data.members || [];
  if (!list.length) { wrap.appendChild(el("p", "muted", "No members found.")); return; }
  list.forEach((m) => {
    const card = el("article", "item-card");
    const head = el("div", "item-head");
    head.appendChild(el("h3", "", m.userId));
    head.appendChild(pill(m.role || "viewer", statusKind(m.role)));
    card.appendChild(head);
    card.appendChild(el("p", "muted", "Status: " + (m.status || "active") + " · " + shortId(m.id)));
    const remove = el("button", "small danger", "Remove");
    remove.type = "button";
    remove.addEventListener("click", async () => {
      try {
        await api("/api/organizations/members/" + m.id, { method: "DELETE" });
        toast("Member removed.");
        await loadMembers();
      } catch (e) { showError("Remove failed: " + e.message); }
    });
    card.appendChild(remove);
    wrap.appendChild(card);
  });
}
async function loadAll() {
  showError("");
  try { setStatus("Loading identity…"); await loadIdentity(); }
  catch (e) {
    showError("Identity failed: " + e.message);
    token = ""; localStorage.removeItem(TOKEN_KEY);
    $("workspace").hidden = true; $("auth-panel").hidden = false; $("signin-form").hidden = false;
    $("signout").hidden = true; $("role").hidden = true;
    stopPolling(); closeDetail(); setStatus(""); return;
  }
  setStatus("Loading workspace…");
  await Promise.allSettled([
    safeLoad("Usage", loadUsage),
    safeLoad("Automations", loadAutomations),
    safeLoad("Runs", loadRuns),
    safeLoad("Schedules", loadSchedules),
    safeLoad("Inbox", loadNotifications),
    safeLoad("Members", loadMembers),
  ]);
  setStatus("Ready.");
  startPolling();
}
function resetToSignIn() {
  token = ""; localStorage.removeItem(TOKEN_KEY);
  $("identity").textContent = "Not signed in";
  $("workspace").hidden = true; $("auth-panel").hidden = false;
  $("signin-form").hidden = false; $("signout").hidden = true; $("role").hidden = true;
  stopPolling(); closeDetail(); toast("");
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => setActiveTab(tab.getAttribute("data-tab")));
});
$("signin-form").addEventListener("submit", async (event) => {
  event.preventDefault(); showError("");
  const form = new FormData(event.target);
  const body = { email: form.get("email"), password: form.get("password") };
  try {
    setStatus("Signing in…");
    const result = await api("/api/auth/signin", { method: "POST", body: JSON.stringify(body) });
    if (!result || !result.token) throw new Error("Sign-in response did not contain a token");
    token = result.token; localStorage.setItem(TOKEN_KEY, token);
    await loadAll();
  } catch (e) { setStatus(""); showError("Sign-in failed: " + e.message); }
});
$("signout").addEventListener("click", resetToSignIn);
$("toast-close").addEventListener("click", () => toast(""));
$("org-select").addEventListener("change", async (event) => {
  try {
    const result = await api("/api/auth/switch-org", { method: "POST", body: JSON.stringify({ orgId: event.target.value }) });
    token = result.token; localStorage.setItem(TOKEN_KEY, token); await loadAll();
  } catch (e) { showError("Organization switch failed: " + e.message); }
});
$("goto-runs").addEventListener("click", () => setActiveTab("runs"));
$("run-detail-close").addEventListener("click", closeDetail);
$("refresh-runs").addEventListener("click", () => loadRuns().catch((e) => showError(e.message)));
$("refresh-notifications").addEventListener("click", () => loadNotifications().catch((e) => showError(e.message)));
$("run-filter").addEventListener("change", () => renderRuns(runsCache));
$("automation-form").addEventListener("submit", async (event) => {
  event.preventDefault(); showError("");
  const form = new FormData(event.target);
  let workflow;
  try { workflow = JSON.parse(String(form.get("workflow"))); }
  catch { showError("Workflow steps must be valid JSON"); return; }
  if (!workflow || typeof workflow !== "object") { showError("Workflow must be a JSON object or array"); return; }
  if (!workflow.steps) workflow = { steps: Array.isArray(workflow) ? workflow : [] };
  const body = { name: form.get("name"), description: form.get("description"), instructions: form.get("instructions"), workflow };
  try {
    await api("/api/automations", { method: "POST", body: JSON.stringify(body) });
    event.target.reset(); toast("Automation created.");
    await loadAutomations();
  } catch (e) { showError("Automation create failed: " + e.message); }
});
$("member-form").addEventListener("submit", async (event) => {
  event.preventDefault(); showError("");
  const form = new FormData(event.target);
  const body = { userId: form.get("userId"), role: form.get("role") };
  try {
    await api("/api/organizations/members", { method: "POST", body: JSON.stringify(body) });
    event.target.reset(); toast("Member added."); await loadMembers();
  } catch (e) { showError("Member add failed: " + e.message); }
});
$("schedule-form").addEventListener("submit", async (event) => {
  event.preventDefault(); showError("");
  const form = new FormData(event.target);
  const automationId = String(form.get("automationId") || "");
  if (!automationId) { showError("Select an automation first."); return; }
  const body = { automationId, name: form.get("name"), everyMs: Number(form.get("everyMs")) };
  const condition = String(form.get("condition") ?? "").trim();
  if (condition) {
    try { body.condition = JSON.parse(condition); }
    catch { showError("Condition must be valid JSON"); return; }
  }
  try {
    await api("/api/schedules", { method: "POST", body: JSON.stringify(body) });
    event.target.reset(); populateScheduleSelect(); toast("Schedule created."); await loadSchedules();
  } catch (e) { showError("Schedule create failed: " + e.message); }
});
if (token) loadAll();
`;
