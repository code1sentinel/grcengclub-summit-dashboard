// Summit dashboard client. Server-side KPIs come from /api/*; registrations stay live
// through a Neon Realtime subscription to a sealed query issued by our own server.
import { createRealtimeClient } from "@neon/realtime/client";
import {
  createIcons, Calendar, MapPin, Globe, UserPlus, Users, Mic, Handshake, Wallet,
  TrendingUp, TrendingDown, Minus, Star, Radio, Activity,
} from "lucide";

const ICONS = {
  Calendar, MapPin, Globe, UserPlus, Users, Mic, Handshake, Wallet,
  TrendingUp, TrendingDown, Minus, Star, Radio, Activity,
};
const icons = () => createIcons({ icons: ICONS });
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (r) => (r == null ? "–" : `${Math.round(r * 100)}%`);
const money = (n, cur = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);
const compactMoney = (n, cur = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency: cur, notation: "compact", maximumFractionDigits: 1 }).format(n);
const getJson = async (url, init) => { const r = await fetch(url, init); if (!r.ok) throw new Error(`${url} ${r.status}`); return r.json(); };

const MIX_COLORS = ["#E8650A", "#FF8533", "#C45200", "#A85A2A", "#6B3D1A"];
const MS_DAY = 86400000;

const state = { kpis: null, series: [], pipeline: null, board: "speakers", liveRows: null, period: "all" };

function todayMs() {
  const t = state.kpis?.today;
  return t ? Date.parse(`${t}T12:00:00Z`) : Date.parse(state.series.at(-1)?.date ?? Date.now());
}

function clipSeries(series, period) {
  if (period === "all" || !series.length) return series;
  const days = period === "7d" ? 7 : 30;
  const end = todayMs();
  const start = end - days * MS_DAY;
  return series.filter((p) => Date.parse(p.date) >= start);
}

/* ---------- Event header ---------- */
function renderEvent({ event, kpis }) {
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

/* ---------- Capacity / agenda breakdown rows (Sweatpals + Vimeo) ---------- */
function breakdown(id, parts, total) {
  $(id).innerHTML = parts.map((p) => {
    const width = total ? Math.min(100, (p.value / total) * 100) : 0;
    return `<div class="break-row"><span class="label">${esc(p.label)}</span><span class="track"><span class="${p.cls}" style="width:${width}%"></span></span><span class="value">${p.value}</span></div>`;
  }).join("");
}
function renderCapacity({ kpis }) {
  const r = kpis.registrations, a = kpis.agenda;
  const remaining = Math.max(0, r.target - r.total);
  $("cap-total").textContent = `${r.target} spots (example target)`;
  breakdown("cap-rows", [
    { label: "Spots taken", value: r.total, cls: "" },
    { label: "Waitlist", value: r.waitlist, cls: "soft" },
    { label: "Spots remaining", value: remaining, cls: "dim" },
    { label: "Cancelled (not counted)", value: r.cancelled, cls: "dim" },
  ], r.target);
  $("agenda-total").textContent = `${a.planned} planned session slots`;
  breakdown("agenda-rows", [
    { label: "Filled", value: a.filled, cls: "" },
    { label: "Tentative", value: a.tentative, cls: "soft" },
    { label: "Unfilled", value: a.unfilled, cls: "dim" },
  ], a.planned);
}

/* ---------- Overview stats + area chart (Posh + Featurebase) ---------- */
function renderOverviewStats(series, target) {
  const windowed = clipSeries(series, state.period);
  const r = state.kpis?.kpis.registrations;
  const last = windowed.at(-1);
  const first = windowed[0];
  const cumulative = last?.cumulative ?? 0;
  const added = windowed.reduce((s, p) => s + p.count, 0);
  const remaining = Math.max(0, (target ?? 0) - (r?.total ?? cumulative));
  const vs = r ? r.last_7d - r.prev_7d : 0;
  const second = state.period === "all"
    ? { label: "Last 7 days", value: r?.last_7d ?? added, foot: `${vs >= 0 ? "+" : ""}${vs} vs prior 7 days` }
    : { label: state.period === "7d" ? "Last 7 days" : "Last 30 days", value: added, foot: `${windowed.length} day${windowed.length === 1 ? "" : "s"} with sign-ups` };
  $("overview-stats").innerHTML = `
    <div class="stat"><div class="stat-label">Registered</div><div class="stat-value">${r?.total ?? cumulative}</div><div class="stat-foot">of ${target} target</div></div>
    <div class="stat"><div class="stat-label">${second.label}</div><div class="stat-value">${second.value}</div><div class="stat-foot">${esc(second.foot)}</div></div>
    <div class="stat"><div class="stat-label">Spots remaining</div><div class="stat-value">${remaining}</div><div class="stat-foot">${first && last && state.period !== "all" ? `${esc(first.date)} – ${esc(last.date)}` : "example target"}</div></div>`;
}

function renderChart(series, target) {
  const windowed = clipSeries(series, state.period);
  const daily = state.period !== "all";
  renderOverviewStats(series, target);
  if (!windowed.length) {
    $("reg-chart").innerHTML = `<p class="muted">No registrations in this period.</p>`;
    $("chart-caption").textContent = daily ? `0 new in this period · target ${target}` : "No registrations yet";
    return;
  }
  const W = 1000, H = 240, P = { l: 40, r: 16, t: 16, b: 28 };
  const yVal = (p) => (daily ? p.count : p.cumulative);
  const maxY = Math.max(daily ? 4 : 10, Math.ceil(Math.max(...windowed.map(yVal), 1) / (daily ? 2 : 20)) * (daily ? 2 : 20));
  const t0 = Date.parse(windowed[0].date);
  const t1 = Date.parse(windowed.at(-1).date);
  const span = Math.max(1, t1 - t0);
  const x = (d) => P.l + ((Date.parse(d) - t0) / span) * (W - P.l - P.r);
  const y = (v) => H - P.b - (v / maxY) * (H - P.t - P.b);
  const pts = windowed.map((p) => [x(p.date), y(yVal(p))]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${pts.at(-1)[0].toFixed(1)},${H - P.b} L${pts[0][0].toFixed(1)},${H - P.b} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxY * f));
  const labels = [];
  if (daily) {
    const step = windowed.length > 12 ? Math.ceil(windowed.length / 6) : 1;
    windowed.forEach((p, i) => {
      if (i % step === 0 || i === windowed.length - 1) {
        const d = new Date(`${p.date}T12:00:00Z`);
        labels.push({ x: x(p.date), text: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) });
      }
    });
  } else {
    const seen = new Set();
    for (const p of windowed) {
      const d = new Date(`${p.date}T12:00:00Z`);
      const key = `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      labels.push({ x: x(p.date), text: d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }) });
    }
  }
  $("reg-chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${daily ? "Daily" : "Cumulative"} registrations">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8650A" stop-opacity=".45"/><stop offset="1" stop-color="#E8650A" stop-opacity="0"/></linearGradient></defs>
    <g class="grid">${ticks.map((v) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${P.l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("")}</g>
    ${labels.map((l) => `<text x="${l.x}" y="${H - 6}" text-anchor="middle">${esc(l.text)}</text>`).join("")}
    <path d="${area}" fill="url(#g)"/>
    <path d="${line}" fill="none" stroke="#E8650A" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
  </svg>`;
  const latest = windowed.at(-1).cumulative;
  $("chart-caption").textContent = daily
    ? `${windowed.reduce((s, p) => s + p.count, 0)} new in this period · ${latest} registered overall`
    : `${latest} registered · target ${target}`;
}

function ticketMix(rows) {
  const map = new Map();
  let total = 0;
  for (const r of rows ?? []) {
    if (r.status !== "Registered") continue;
    total += 1;
    map.set(r.ticket_type || "Other", (map.get(r.ticket_type || "Other") ?? 0) + 1);
  }
  const parts = [...map.entries()].sort((a, b) => b[1] - a[1]).map(([label, value], i) => ({
    label, value, color: MIX_COLORS[i % MIX_COLORS.length],
  }));
  return { total, parts };
}

function renderLivePanel() {
  const rows = state.liveRows;
  const mix = ticketMix(rows);
  const connected = $("live-pill").dataset.state;
  const r = 36, c = 2 * Math.PI * r;
  let offset = 0;
  const rings = mix.parts.map((p) => {
    const len = mix.total ? (p.value / mix.total) * c : 0;
    const el = `<circle cx="48" cy="48" r="${r}" fill="none" stroke="${p.color}" stroke-width="9" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 48 48)"/>`;
    offset += len;
    return el;
  }).join("");
  const emptyRing = `<circle cx="48" cy="48" r="${r}" fill="none" stroke="#3A3A3A" stroke-width="9"/>`;
  $("live-panel").innerHTML = `
    <div>
      <div class="kpi-label"><span class="icon-well sm"><i data-lucide="activity"></i></span><span class="eyebrow">Realtime</span></div>
      <div class="live-count">${mix.total || (rows ? 0 : "–")}</div>
      <div class="muted">${connected === "live" ? "Live registered tickets" : connected === "error" ? "Offline — showing last known" : "Connecting to live registrations"}</div>
    </div>
    <div class="mix">
      <svg class="donut" viewBox="0 0 96 96" role="img" aria-label="Ticket mix">
        ${emptyRing}${rings}
        <text x="48" y="46" text-anchor="middle" class="donut-n">${mix.total || "–"}</text>
        <text x="48" y="60" text-anchor="middle" class="donut-l">Tickets</text>
      </svg>
      <ul class="mix-legend">${mix.parts.length
        ? mix.parts.map((p) => `<li><span><span class="swatch" style="background:${p.color}"></span>${esc(p.label)}</span><b>${p.value} · ${pct(p.value / mix.total)}</b></li>`).join("")
        : `<li class="muted">Ticket mix appears when live data arrives.</li>`}</ul>
    </div>`;
}

/* ---------- Kanban ---------- */
const SPEAKER_COLS = ["Proposed", "Under review", "Accepted", "Confirmed", "Declined", "Withdrawn"];
const SPONSOR_COLS = ["Prospect", "Conversation", "Proposal", "Committed", "Declined"];
const OUT = new Set(["Declined", "Withdrawn"]);
function renderKanban() {
  const p = state.pipeline; if (!p) return;
  const isSpk = state.board === "speakers";
  const rows = isSpk ? p.speakers : p.sponsors;
  const cols = isSpk ? SPEAKER_COLS : SPONSOR_COLS;
  const key = isSpk ? "status" : "stage";
  $("kanban").innerHTML = cols.map((col) => {
    const items = rows.filter((r) => r[key] === col);
    const cards = items.map((r) => isSpk
      ? `<div class="k-card"><div class="k-title">${esc(r.full_name)}</div><div class="k-sub">${esc(r.session_title)}</div>
          <div class="k-tags"><span class="tag">${esc(r.track ?? "")}</span>${r.status === "Confirmed" ? ["bio", "headshot", "slides"].map((k) => `<span class="tag ${r[`${k}_received`] ? "" : "off"}">${k}</span>`).join("") : ""}</div></div>`
      : `<div class="k-card"><div class="k-title">${esc(r.organization)}</div><div class="k-sub">${esc(r.tier)} · ${money(r.amount_committed || r.amount_asked, r.currency)}${r.amount_committed ? " committed" : " asked"}</div></div>`
    ).join("");
    return `<div class="column ${OUT.has(col) ? "out" : ""}"><div class="column-head"><span>${col}</span><span class="count">${items.length}</span></div>${cards}</div>`;
  }).join("");
}

/* ---------- Feedback and budget (Meetup score + Featurebase tables) ---------- */
function renderFeedback(fb) {
  const o = fb.overall;
  const full = Math.round(o.score);
  $("feedback-top").innerHTML = `
    <div><div class="big-number">${o.score.toFixed(1)}</div><div class="stars">${[1, 2, 3, 4, 5].map((i) => `<i data-lucide="star" class="${i <= full ? "filled" : ""}"></i>`).join("")}</div><div class="muted">${o.responses} responses</div></div>
    <div><div class="big-number">${pct(o.attended / o.registered)}</div><div class="muted" style="margin-top:6px">showed up</div><div class="muted">${o.attended} of ${o.registered} registered</div></div>`;
  const max = Math.max(...fb.sessions.map((s) => s.score), 5);
  $("feedback-bars").innerHTML = fb.sessions.slice().sort((a, b) => b.score - a.score).map((s) =>
    `<div class="table-row"><span class="fill" style="width:${(s.score / max) * 100}%"></span><span class="label" title="${esc(s.session)}">${esc(s.session)}</span><span class="value">${s.score.toFixed(1)}</span></div>`).join("");
  document.querySelectorAll("#feedback-top .stars svg").forEach((svg, i) => { if (i < full) svg.classList.add("filled"); });
}
function renderBudget(rows, { kpis }) {
  const max = Math.max(...rows.map((r) => r.budgeted), 1);
  $("budget-total").textContent = `${money(kpis.budget.budgeted, kpis.budget.currency)} budgeted`;
  $("budget-bars").innerHTML = rows.map((r) =>
    `<div class="table-row" title="spent ${money(r.spent)} of ${money(r.budgeted)}"><span class="fill" style="width:${(r.budgeted / max) * 100}%"></span><span class="label">${esc(r.category)}</span><span class="value">${compactMoney(r.budgeted)}</span></div>`).join("");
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
function paintChart() {
  renderChart(state.series, state.kpis?.kpis.registrations.target ?? 0);
}
async function loadAll() {
  const [, series, pipeline, feedback, budget] = await Promise.all([
    loadKpis(), getJson("/api/registrations/series"), getJson("/api/pipeline"), getJson("/api/feedback"), getJson("/api/budget"),
  ]);
  state.series = series; state.pipeline = pipeline;
  paintChart();
  renderKanban(); renderFeedback(feedback); renderBudget(budget, state.kpis);
  renderLivePanel();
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
  renderLivePanel();
  if (!prev) return; // first authoritative result: the REST load already rendered it
  const before = new Set(prev.map((r) => r.id));
  const added = rows.filter((r) => !before.has(r.id));
  state.series = seriesFromRows(rows);
  paintChart();
  if (added.length) toast(`New registration ${added[0].id} (${added[0].ticket_type ?? "ticket"})`);
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    await loadKpis(); icons();
    const card = $("kpi-registrations"); card?.classList.add("flash"); setTimeout(() => card?.classList.remove("flash"), 1500);
  }, 250);
}
async function startLive() {
  const pill = $("live-pill");
  const setState = (s) => {
    pill.dataset.state = s;
    $("live-text").textContent = s === "live" ? "Live" : s === "error" ? "Offline" : s === "stale" ? "Renewing" : "Connecting";
    renderLivePanel();
  };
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
  document.querySelectorAll(".tab").forEach((x) => {
    x.classList.toggle("active", x === b);
    x.setAttribute("aria-selected", x === b ? "true" : "false");
  });
  state.board = b.dataset.board; renderKanban(); icons();
}));
document.querySelectorAll(".seg").forEach((b) => b.addEventListener("click", () => {
  state.period = b.dataset.period;
  document.querySelectorAll(".seg").forEach((x) => {
    x.classList.toggle("active", x === b);
    x.setAttribute("aria-pressed", x === b ? "true" : "false");
  });
  paintChart();
}));
$("add-registration").addEventListener("click", async (e) => {
  const button = e.currentTarget; // currentTarget is null after the first await
  button.disabled = true;
  try { await getJson("/api/registrations/example", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ticketType: "Regular" }) }); }
  finally { button.disabled = false; }
});

icons();
renderLivePanel();
loadAll().then(startLive).catch((err) => { console.error(err); $("event-name").textContent = "Could not load data. Is the server running and seeded?"; });
