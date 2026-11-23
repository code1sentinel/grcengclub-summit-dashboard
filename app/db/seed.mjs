// Loads the EXAMPLE rows from template/csv/ into Postgres. Upserts by ID, so it is safe to rerun.
// Refuses any registration or speaker row that is not labelled EXAMPLE DATA with an @example.com email.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parse } from "csv-parse/sync";
import { createClient } from "./pool.mjs";
import { loadEnv } from "../env.mjs";

const csvDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../template/csv");
const readCsv = async (name) => parse(await readFile(path.join(csvDir, name), "utf8"), { columns: true, skip_empty_lines: true, trim: true });
const blank = (v) => (v === undefined || v === "" || v === "—" ? null : v);
const yes = (v) => /^(yes|true|y)$/i.test(String(v ?? ""));
const num = (v) => (blank(v) === null ? 0 : Number(String(v).replace(/[^0-9.-]/g, "")));
const int = (v) => (blank(v) === null ? null : parseInt(v, 10));

function assertExample(table, rows, emailField) {
  for (const r of rows) {
    const label = r["Data label"];
    const email = r[emailField];
    if (label !== "EXAMPLE DATA" || (email && !/@example\.com$/i.test(email))) {
      throw new Error(`${table}: row ${Object.values(r)[0]} is not labelled EXAMPLE DATA with an @example.com email. Seed only loads example data.`);
    }
  }
}

async function upsert(client, table, columns, rows) {
  if (!rows.length) return 0;
  const cols = columns.join(", ");
  const updates = columns.slice(1).map((c) => `${c} = EXCLUDED.${c}`).join(", ");
  for (const row of rows) {
    const params = columns.map((_, i) => `$${i + 1}`).join(", ");
    await client.query(`INSERT INTO ${table} (${cols}) VALUES (${params}) ON CONFLICT (${columns[0]}) DO UPDATE SET ${updates}`, row);
  }
  return rows.length;
}

const env = loadEnv();
const client = createClient(env.databaseUrlUnpooled);
await client.connect();
const counts = {};
try {
  await client.query("BEGIN");

  const config = await readCsv("Config.csv");
  counts.config = await upsert(client, "config", ["setting", "value", "notes"],
    config.map((r) => [r.Setting, blank(r.Value), blank(r.Notes)]));

  const regs = await readCsv("Registrations.csv");
  assertExample("Registrations", regs, "Email");
  counts.registrations = await upsert(client, "registrations",
    ["id", "registered_date", "ticket_type", "status", "country", "time_zone", "source", "org_type", "attendee_name", "email", "data_label"],
    regs.map((r) => [r["Registration ID"], r["Registered date"], blank(r["Ticket type"]), r.Status, blank(r.Country), blank(r["Time zone"]), blank(r["Source / UTM"]), blank(r["Organization type"]), blank(r["Attendee name"]), blank(r.Email), r["Data label"]]));

  const speakers = await readCsv("Speakers.csv");
  assertExample("Speakers", speakers, "Email");
  counts.speakers = await upsert(client, "speakers",
    ["id", "status", "full_name", "email", "organization", "country", "time_zone", "session_title", "track", "bio_received", "headshot_received", "slides_received", "date_submitted", "notes", "data_label"],
    speakers.map((r) => [r["Speaker ID"], r.Status, blank(r["Full name"]), blank(r.Email), blank(r.Organization), blank(r.Country), blank(r["Time zone"]), blank(r["Proposed session title"]), blank(r.Track), yes(r["Bio received"]), yes(r["Headshot received"]), yes(r["Slides received"]), blank(r["Date submitted"]), blank(r.Notes), r["Data label"]]));

  const agenda = await readCsv("Agenda.csv");
  counts.agenda = await upsert(client, "agenda",
    ["id", "day_label", "slot_date", "start_time", "end_time", "track", "room", "session_type", "session_title", "speaker_name", "speaker_id", "status", "notes", "data_label"],
    agenda.map((r) => [r["Slot ID"], blank(r["Day label"]), blank(r.Date), blank(r.Start), blank(r.End), blank(r.Track), blank(r.Room), blank(r["Session type"]), blank(r["Session title"]), blank(r["Speaker name"]), blank(r["Speaker ID"]), blank(r.Status), blank(r.Notes), r["Data label"] || "EXAMPLE DATA"]));

  const sponsors = await readCsv("Sponsors.csv");
  counts.sponsors = await upsert(client, "sponsors",
    ["id", "organization", "stage", "tier", "amount_asked", "amount_committed", "currency", "deliverables", "deliverables_status", "owner", "notes"],
    sponsors.map((r) => [r["Sponsor ID"], r.Organization, r["Pipeline stage"], blank(r.Tier), num(r["Amount asked"]), num(r["Amount committed"]), r.Currency || "USD", blank(r["Deliverables promised"]), blank(r["Deliverables status"]), blank(r.Owner), blank(r.Notes)]));

  const budget = await readCsv("Budget.csv");
  counts.budget_lines = await upsert(client, "budget_lines",
    ["id", "category", "description", "budgeted", "spent", "owner", "notes"],
    budget.map((r) => [r["Line ID"], r.Category, blank(r.Description), num(r.Budgeted), num(r.Spent), blank(r.Owner), blank(r.Notes)]));

  const tasks = await readCsv("Tasks.csv");
  counts.tasks = await upsert(client, "tasks",
    ["id", "task", "status", "owner", "days_before_event", "due_date", "area", "notes"],
    tasks.map((r) => [r["Task ID"], r.Task, r.Status, blank(r.Owner), int(r["Days before event"]), blank(r["Due date"]), blank(r.Area), blank(r.Notes)]));

  const milestones = await readCsv("Timeline.csv");
  counts.milestones = await upsert(client, "milestones",
    ["id", "milestone", "category", "owner", "days_before_event", "status", "due_date", "notes"],
    milestones.map((r) => [r["Milestone ID"], r.Milestone, blank(r.Category), blank(r.Owner), int(r["Days before event"]), blank(r.Status), blank(r["Due date"]), blank(r.Notes)]));

  const risks = await readCsv("Risks.csv");
  counts.risks = await upsert(client, "risks",
    ["id", "risk", "likelihood", "impact", "owner", "status", "mitigation"],
    risks.map((r) => [r["Risk ID"], r.Risk, blank(r.Likelihood), blank(r.Impact), blank(r.Owner), blank(r.Status), blank(r.Mitigation)]));

  const feedback = await readCsv("Post-event.csv");
  counts.feedback = await upsert(client, "feedback",
    ["id", "session", "registered", "attended", "no_shows", "score", "responses", "recording_views", "notes", "data_label"],
    feedback.map((r) => [r.ID, r.Session, int(r.Registered), int(r.Attended), int(r["No-shows"]), blank(r["Feedback score"]), int(r["Feedback responses"]), int(r["Recording views"]), blank(r.Notes), r["Data label"] || "EXAMPLE DATA"]));

  await client.query("COMMIT");
  for (const [t, n] of Object.entries(counts)) console.log(`seeded ${t.padEnd(14)} ${n} rows`);
  console.log("seed complete (EXAMPLE DATA only)");
} catch (err) {
  await client.query("ROLLBACK");
  throw err;
} finally {
  await client.end();
}
