// Hits every KPI endpoint on the running app and checks the numbers against the
// workbook's Summary tab (template/csv/Summary.csv), which the formulas produced.
import { readFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";

const base = process.env.APP_URL ?? "http://localhost:3000";
const summary = Object.fromEntries(parse(await readFile(new URL("../../template/csv/Summary.csv", import.meta.url)), { columns: true })
  .map((r) => [r["KPI ID"], Number(r.Value)]));
const get = async (p) => { const r = await fetch(base + p); if (!r.ok) throw new Error(`${p} -> ${r.status}`); return r.json(); };

let failed = 0;
const check = (name, actual, expected) => {
  const ok = typeof expected === "number" ? Math.abs(actual - expected) < 0.001 : actual === expected;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name.padEnd(30)} app=${actual}  workbook=${expected}`);
};

console.log(`GET /api/health -> ${JSON.stringify(await get("/api/health"))}`);
const { kpis, today } = await get("/api/kpis");
console.log(`GET /api/kpis (today in event time zone: ${today})`);
check("days_to_event", kpis.days_to_event, summary.days_to_event);
check("registrations_total", kpis.registrations.total, summary.registrations_total);
check("registrations_vs_target", kpis.registrations.vs_target, summary.registrations_vs_target);
check("registrations_last_7d", kpis.registrations.last_7d, summary.registrations_last_7d);
check("registrations_cancelled", kpis.registrations.cancelled, summary.registrations_cancelled);
check("speakers_confirmed", kpis.speakers.confirmed, summary.speakers_confirmed);
check("speakers_confirmed_vs_target", kpis.speakers.vs_target, summary.speakers_confirmed_vs_target);
check("slides_outstanding", kpis.speakers.slides_outstanding, summary.slides_outstanding);
check("sponsors_committed_amount", kpis.sponsorship.committed_amount, summary.sponsors_committed_amount);
check("sponsors_vs_target", kpis.sponsorship.vs_target, summary.sponsors_vs_target);
check("budget_budgeted", kpis.budget.budgeted, summary.budget_budgeted);
check("budget_spent", kpis.budget.spent, summary.budget_spent);
check("budget_remaining", kpis.budget.remaining, summary.budget_remaining);
check("agenda_slots_unfilled", kpis.agenda.unfilled, summary.agenda_slots_unfilled);
check("tasks_overdue", kpis.tasks.overdue, summary.tasks_overdue);
check("milestones_overdue", kpis.milestones.overdue, summary.milestones_overdue);
check("risks_open", kpis.risks_open, summary.risks_open);
check("feedback_score", kpis.feedback.score, summary.feedback_score);
check("no_show_rate", kpis.feedback.no_show_rate, summary.no_show_rate);

const series = await get("/api/registrations/series");
console.log(`GET /api/registrations/series -> ${series.length} days, cumulative ${series.at(-1).cumulative}`);
check("series cumulative = total", series.at(-1).cumulative, kpis.registrations.total);
const pipe = await get("/api/pipeline");
console.log(`GET /api/pipeline -> ${pipe.speakers.length} speakers, ${pipe.sponsors.length} sponsors`);
const fb = await get("/api/feedback");
console.log(`GET /api/feedback -> overall ${fb.overall.score}, ${fb.sessions.length} sessions (simulated=${fb.simulated})`);
const budget = await get("/api/budget");
console.log(`GET /api/budget -> ${budget.length} categories`);
const page = await fetch(base + "/");
console.log(`GET / -> ${page.status} ${page.headers.get("content-type")}`);

console.log(failed ? `\n${failed} check(s) failed` : "\nAll KPI checks passed");
process.exit(failed ? 1 : 0);
