// Summit dashboard client. Server-side KPIs come from /api/*; registrations stay live
// through a Neon Realtime subscription to a sealed query issued by our own server.
import { createRealtimeClient } from "@neon/realtime/client";
import {
  createIcons, CalendarDays, Calendar, MapPin, Globe, UserPlus, Users, Mic, Handshake, Wallet,
  Clock, TrendingUp, TrendingDown, Minus, Star, ClipboardCheck, TriangleAlert, Target, Radio,
} from "lucide";

const ICONS = { CalendarDays, Calendar, MapPin, Globe, UserPlus, Users, Mic, Handshake, Wallet, Clock, TrendingUp, TrendingDown, Minus, Star, ClipboardCheck, TriangleAlert, Target, Radio };
const icons = () => createIcons({ icons: ICONS });
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (r) => (r == null ? "–" : `${Math.round(r * 100)}%`);
const money = (n, cur = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);
const compactMoney = (n, cur = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency: cur, notation: "compact", maximumFractionDigits: 1 }).format(n);
const getJson = async (url, init) => { const r = await fetch(url, init); if (!r.ok) throw new Error(`${url} ${r.status}`); return r.json(); };

const state = { kpis: null, series: [], pipeline: null, board: "speakers", liveRows: null };

/* ---------- Event header ---------- */
function renderEvent({ event, kpis }) {
  $("event-name").textContent = event.eventName;
  const d = new Date(`${event.eventDate}T12:00:00Z`);
  $("event-date").textContent = `${d.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} (placeholder date)`;
  $("event-location").textContent = event.location;
  $("event-tz").textContent = event.timeZone.replace("America/New_York", "US Eastern");
  $("days-to-event").textContent = kpis.days_to_event;
}

/* ---------- KPI strip ---------- */
function delta(now, prev, unit) {
  const diff = now - prev;
  const icon = diff > 0 ? "trending-up" : diff < 0 ? "trending-down" : "minus";
  const cls = diff === 0 ? "flat" : "";
  return `<div class="delta"><b class="${cls}"><i data-lucide="${icon}"></i>${diff > 0 ? "+" : ""}${diff}</b>${unit}</div>`;
}
function kpiCard({ id, icon, label, value, sub, ratio, foot }) {
  return `<article class="card kpi" id="kpi-${id}">
    <div class="kpi-label"><span class="icon-well sm"><i data-lucide="${icon}"></i></span>${esc(label)}</div>
    <div class="kpi-value">${value}${sub ? ` <small>${sub}</small>` : ""}</div>
    ${ratio != null ? `<div class="progress"><span style="width:${Math.min(100, ratio * 100)}%"></span></div>` : ""}
    ${foot ?? ""}
  </article>`;
}
function renderKpis({ kpis }) {
  const r = kpis.registrations, s = kpis.speakers, sp = kpis.sponsorship, b = kpis.budget, f = kpis.feedback;
  $("kpi-strip").innerHTML = [
    kpiCard({ id: "registrations", icon: "users", label: "Registrations", value: r.total, sub: `/ ${r.target}`, ratio: r.vs_target,
      foot: delta(r.last_7d, r.prev_7d, `${r.last_7d} in the last 7 days (prior 7: ${r.prev_7d})`) }),
    kpiCard({ id: "speakers", icon: "mic", label: "Speakers confirmed", value: s.confirmed, sub: `/ ${s.target}`, ratio: s.vs_target,
      foot: `<div class="delta"><b>${s.accepted}</b>accepted, awaiting confirmation</div>` }),
    kpiCard({ id: "sponsors", icon: "handshake", label: "Sponsorship", value: compactMoney(sp.committed_amount, sp.currency), sub: `/ ${compactMoney(sp.target, sp.currency)}`, ratio: sp.vs_target,
      foot: `<div class="delta"><b>${compactMoney(sp.open_pipeline, sp.currency)}</b>still in the open pipeline</div>` }),
    kpiCard({ id: "budget", icon: "wallet", label: "Budget spent", value: compactMoney(b.spent, b.currency), sub: `/ ${compactMoney(b.budgeted, b.currency)}`, ratio: b.spent_vs_budget,
      foot: `<div class="delta"><b>${compactMoney(b.remaining, b.currency)}</b>remaining</div>` }),
    kpiCard({ id: "feedback", icon: "star", label: "Feedback score", value: f ? f.score.toFixed(1) : "–", sub: "/ 5",
      ratio: f ? f.score / 5 : null, foot: `<div class="delta"><b class="flat">Simulated</b>${f ? `${f.responses} responses` : ""}</div>` }),
  ].join("");
}

/* ---------- Capacity bars (Sweatpals pattern) ---------- */
function stack(barId, legendId, parts, total) {
  $(legendId).innerHTML = parts.map((p) => `<li><span><span class="swatch ${p.cls}"></span>${esc(p.label)}</span><b>${p.value}</b></li>`).join("");
  $(barId).innerHTML = parts.filter((p) => p.cls !== "s4").map((p) => `<span class="${p.cls}" style="width:${total ? (p.value / total) * 100 : 0}%"></span>`).join("");
}
function renderCapacity({ kpis }) {
  const r = kpis.registrations, a = kpis.agenda;
  const remaining = Math.max(0, r.target - r.total);
  $("cap-total").textContent = `${r.target} spots (example target)`;
  stack("cap-bar", "cap-legend", [
    { label: "Spots taken", value: r.total, cls: "s1" },
    { label: "Waitlist", value: r.waitlist, cls: "s2" },
    { label: "Spots remaining", value: remaining, cls: "s4" },
    { label: "Cancelled (not counted)", value: r.cancelled, cls: "s4" },
  ], r.target);
  $("agenda-total").textContent = `${a.planned} planned session slots`;
  stack("agenda-bar", "agenda-legend", [
    { label: "Filled", value: a.filled, cls: "s1" },
    { label: "Tentative", value: a.tentative, cls: "s2" },
    { label: "Unfilled", value: a.unfilled, cls: "s3" },
  ], a.planned);
}

/* ---------- Registration area chart (Posh pattern) ---------- */
function renderChart(series, target) {
  const W = 1000, H = 240, P = { l: 36, r: 12, t: 12, b: 26 };
  if (!series.length) { $("reg-chart").innerHTML = `<p class="muted">No registrations yet.</p>`; return; }
  const t0 = Date.parse(series[0].date), t1 = Date.parse(series.at(-1).date) || t0 + 1;
  const maxY = Math.max(10, Math.ceil(series.at(-1).cumulative / 20) * 20);
  const x = (d) => P.l + ((Date.parse(d) - t0) / Math.max(1, t1 - t0)) * (W - P.l - P.r);
  const y = (v) => H - P.b - (v / maxY) * (H - P.t - P.b);
  const pts = series.map((p) => [x(p.date), y(p.cumulative)]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${pts.at(-1)[0].toFixed(1)},${H - P.b} L${pts[0][0].toFixed(1)},${H - P.b} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxY * f));
  const months = [];
  for (let d = new Date(t0); d.getTime() <= t1; d.setUTCMonth(d.getUTCMonth() + 1, 1)) months.push(new Date(d));
  $("reg-chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Cumulative registrations">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8650A" stop-opacity=".55"/><stop offset="1" stop-color="#E8650A" stop-opacity="0"/></linearGradient></defs>
    <g class="grid">${ticks.map((v) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${P.l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("")}</g>
    ${months.map((m) => `<text x="${x(m.toISOString().slice(0, 10))}" y="${H - 6}" text-anchor="middle">${m.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</text>`).join("")}
    <path d="${area}" fill="url(#g)"/>
    <path d="${line}" fill="none" stroke="#E8650A" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
  </svg>`;
  $("chart-caption").textContent = `${series.at(-1).cumulative} registered · target ${target}`;
}

/* ---------- Kanban (Homerun pattern) ---------- */
const SPEAKER_COLS = ["Proposed", "Under review", "Accepted", "Confirmed", "Declined", "Withdrawn"];
const SPONSOR_COLS = ["Prospect", "Conversation", "Proposal", "Committed", "Declined"];
const OUT = new Set(["Declined", "Withdrawn"]);
function renderKanban() {
  const p = state.pipeline; if (!p) return;
  const isSpk = state.board === "speakers";
  const rows = isSpk ? p.speakers : p.sponsors;
  const cols = isSpk ? SPEAKER_COLS : SPONSOR_COLS;
  const key = isSpk ? "status" : "stage";
  $("kanban").innerHTML = cols.map((c) => {
    const items = rows.filter((r) => r[key] === c);
    const cards = items.map((r) => isSpk
      ? `<div class="k-card"><div class="k-title">${esc(r.full_name)}</div><div class="k-sub">${esc(r.session_title)}</div>
          <div class="k-tags"><span class="tag">${esc(r.track ?? "")}</span>${r.status === "Confirmed" ? ["bio", "headshot", "slides"].map((k) => `<span class="tag ${r[`${k}_received`] ? "" : "off"}">${k}</span>`).join("") : ""}</div></div>`
      : `<div class="k-card"><div class="k-title">${esc(r.organization)}</div><div class="k-sub">${esc(r.tier)} · ${money(r.amount_committed || r.amount_asked, r.currency)}${r.amount_committed ? " committed" : " asked"}</div></div>`
    ).join("");
    return `<div class="column ${OUT.has(c) ? "out" : ""}"><div class="column-head"><span>${c}</span><span class="count">${items.length}</span></div>${cards}</div>`;
  }).join("");
}

/* ---------- Feedback (Meetup pattern) and budget ---------- */
function renderFeedback(fb) {
  const o = fb.overall;
  const full = Math.round(o.score);
  $("feedback-top").innerHTML = `
    <div><div class="big-number">${o.score.toFixed(1)}</div><div class="stars">${[1, 2, 3, 4, 5].map((i) => `<i data-lucide="star" class="${i <= full ? "filled" : ""}"></i>`).join("")}</div><div class="muted">${o.responses} responses</div></div>
    <div><div class="big-number">${pct(o.attended / o.registered)}</div><div class="muted" style="margin-top:6px">showed up</div><div class="muted">${o.attended} of ${o.registered} registered</div></div>`;
  $("feedback-bars").innerHTML = fb.sessions.slice().sort((a, b) => b.score - a.score).map((s) =>
    `<div class="bar-row"><span class="label" title="${esc(s.session)}">${esc(s.session)}</span><span class="track"><span style="width:${(s.score / 5) * 100}%"></span></span><span class="value">${s.score.toFixed(1)}</span></div>`).join("");
  document.querySelectorAll("#feedback-top .stars svg").forEach((svg, i) => { if (i < full) svg.classList.add("filled"); });
}
function renderBudget(rows, { kpis }) {
  const max = Math.max(...rows.map((r) => r.budgeted), 1);
  $("budget-total").textContent = `${money(kpis.budget.budgeted, kpis.budget.currency)} budgeted`;
  $("budget-bars").innerHTML = rows.map((r) =>
    `<div class="bar-row"><span class="label">${esc(r.category)}</span><span class="track" title="spent ${money(r.spent)} of ${money(r.budgeted)}"><span style="width:${(r.budgeted / max) * 100}%"></span></span><span class="value">${compactMoney(r.budgeted)}</span></div>`).join("");
  const k = kpis;
  $("ops").innerHTML = [
    ["Open tasks", k.tasks.open, `${k.tasks.overdue} overdue`],
    ["Milestones done", `${k.milestones.complete}/${k.milestones.total}`, `${k.milestones.overdue} overdue`],
    ["Open risks", k.risks_open, "open or mitigating"],
  ].map(([l, n, s]) => `<div class="op"><div class="l">${l}</div><div class="n">${n}</div><div class="muted">${s}</div></div>`).join("");
}

/* ---------- Data loading ---------- */
async function loadKpis() {
  state.kpis = await getJson("/api/kpis");
  renderEvent(state.kpis); renderKpis(state.kpis); renderCapacity(state.kpis);
}
async function loadAll() {
  const [, series, pipeline, feedback, budget] = await Promise.all([
    loadKpis(), getJson("/api/registrations/series"), getJson("/api/pipeline"), getJson("/api/feedback"), getJson("/api/budget"),
  ]);
  state.series = series; state.pipeline = pipeline;
  renderChart(series, state.kpis.kpis.registrations.target);
  renderKanban(); renderFeedback(feedback); renderBudget(budget, state.kpis);
  icons();
}

/* ---------- Realtime: live registrations ---------- */
function seriesFromRows(rows) {
  const byDate = new Map();
  for (const r of rows) if (r.status === "Registered") byDate.set(r.registered_date, (byDate.get(r.registered_date) ?? 0) + 1);
  let total = 0;
  return [...byDate.keys()].sort().map((d) => ({ date: d, count: byDate.get(d), cumulative: (total += byDate.get(d)) }));
}
function toast(text) {
  const t = $("toast");
  t.innerHTML = `<i data-lucide="radio"></i><span>${esc(text)}</span>`; t.hidden = false; icons();
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 4000);
}
let refreshTimer;
function onLiveRows(rows) {
  const prev = state.liveRows;
  state.liveRows = rows;
  window.__liveRegistrations = rows.length; // read by the e2e test
  if (!prev) return; // first authoritative result: the REST load already rendered it
  const before = new Set(prev.map((r) => r.id));
  const added = rows.filter((r) => !before.has(r.id));
  state.series = seriesFromRows(rows);
  renderChart(state.series, state.kpis?.kpis.registrations.target ?? 0);
  if (added.length) toast(`New registration ${added[0].id} (${added[0].ticket_type ?? "ticket"})`);
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    await loadKpis(); icons();
    const card = $("kpi-registrations"); card?.classList.add("flash"); setTimeout(() => card?.classList.remove("flash"), 1500);
  }, 250);
}
async function startLive() {
  const pill = $("live-pill");
  const setState = (s) => { pill.dataset.state = s; $("live-text").textContent = s === "live" ? "Live" : s === "error" ? "Offline" : s === "stale" ? "Renewing" : "Connecting"; };
  const issue = () => getJson("/api/live/registrations", { method: "POST" });
  const { url, sealedQuery } = await issue();
  const client = createRealtimeClient({ url });
  const sub = client.subscribe(sealedQuery);
  sub.onChange(async ({ data, status, error }) => {
    setState(status);
    if (error) console.warn("Realtime:", error.message);
    if (status === "stale") { try { sub.renew((await issue()).sealedQuery); } catch (e) { console.warn(e); } }
    if (data && status === "live") onLiveRows(data);
  });
}

document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === b));
  state.board = b.dataset.board; renderKanban(); icons();
}));
$("add-registration").addEventListener("click", async (e) => {
  const button = e.currentTarget; // currentTarget is null after the first await
  button.disabled = true;
  try { await getJson("/api/registrations/example", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ticketType: "Regular" }) }); }
  finally { button.disabled = false; }
});

icons();
loadAll().then(startLive).catch((err) => { console.error(err); $("event-name").textContent = "Could not load data. Is the server running and seeded?"; });
