// Express server: JSON KPI endpoints, a sealed Realtime query for live registrations,
// and the built dashboard from dist/client. Binds to localhost only.
import express from "express";
import { createPool } from "../db/pool.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { createRealtime, rawSql } from "@neon/realtime/server";
import { loadEnv } from "../env.mjs";
import { getKpis, getRegistrationSeries, getPipeline, getFeedback, getBudget } from "./queries.mjs";

const env = loadEnv();
const pool = createPool(env.databaseUrl);
const realtime = createRealtime({ secret: env.realtimeSecret, db: env.dbName });

// The live query the browser subscribes to. Non-personal columns only: no names or emails.
const liveRegistrationsQuery = () =>
  rawSql("SELECT id, registered_date::text AS registered_date, status, ticket_type FROM registrations");

const app = express();
app.use(express.json({ limit: "10kb" }));

const route = (fn) => async (req, res) => {
  try { res.json(await fn(req)); }
  catch (err) { console.error(`${req.method} ${req.path} failed:`, err.message); res.status(500).json({ error: "Query failed" }); }
};

app.get("/api/health", route(async () => ({ ok: (await pool.query("SELECT 1 AS ok")).rows[0].ok === 1 })));
app.get("/api/kpis", route(() => getKpis(pool)));
app.get("/api/registrations/series", route(() => getRegistrationSeries(pool)));
app.get("/api/pipeline", route(() => getPipeline(pool)));
app.get("/api/feedback", route(() => getFeedback(pool)));
app.get("/api/budget", route(() => getBudget(pool)));

// Browser asks for a short-lived sealed capability plus the public WebSocket URL.
// The Realtime secret never leaves the server.
app.post("/api/live/registrations", route(async () => ({
  url: env.realtimeUrl,
  sealedQuery: await realtime.seal({ query: liveRegistrationsQuery() }),
})));

// Adds one EXAMPLE registration, for demos and the realtime test. Real registrations come from the Sheet feeds.
const TICKETS = ["Early bird", "Regular", "Speaker", "Sponsor", "Volunteer"];
app.post("/api/registrations/example", route(async (req) => {
  const ticket = TICKETS.includes(req.body?.ticketType) ? req.body.ticketType : "Regular";
  const id = `RG-X${Date.now().toString(36).toUpperCase()}`;
  const { rows } = await pool.query(
    `INSERT INTO registrations (id, registered_date, ticket_type, status, country, time_zone, source, org_type,
                                attendee_name, email, data_label)
     VALUES ($1, (now() AT TIME ZONE 'America/New_York')::date, $2, 'Registered', 'United States', 'America/New_York',
             'dashboard-demo', 'Example', 'Example Attendee', lower($1) || '@example.com', 'EXAMPLE DATA')
     RETURNING id, registered_date::text, ticket_type, status`, [id, ticket]);
  return rows[0];
}));

const clientDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../dist/client");
if (existsSync(clientDir)) {
  app.use(express.static(clientDir, { index: "index.html" }));
} else {
  app.get("/", (_req, res) => res.status(503).send("Run `npm run build` first, then `npm start`."));
}

const server = app.listen(env.port, "127.0.0.1", () => {
  console.log(`Summit dashboard on http://localhost:${env.port} (EXAMPLE DATA)`);
});
const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
