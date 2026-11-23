// End-to-end Realtime test from a trusted Node process:
// subscribe to registrations, insert one EXAMPLE registration through the running app,
// wait for the live event, then delete the test row and wait for that event too.
import { createRealtime, rawSql } from "@neon/realtime/server";
import { loadEnv } from "../env.mjs";
import { createPool } from "../db/pool.mjs";

const base = process.env.APP_URL ?? "http://localhost:3000";
const env = loadEnv();
const realtime = createRealtime({ secret: env.realtimeSecret, db: env.dbName, url: env.realtimeUrl, logLevel: "warn" });
const pool = createPool(env.databaseUrl, 1);
const sub = await realtime.subscribe(rawSql("SELECT id, status FROM registrations"));

const waitFor = (pred, label, ms = 30000) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => { stop(); reject(new Error(`timed out waiting for ${label}`)); }, ms);
  const stop = sub.onChange(({ data, status, error }) => {
    if (error) console.log("subscription error:", error.message);
    if (status === "live" && data && pred(data)) { clearTimeout(timer); stop(); resolve(data); }
  });
});

let exitCode = 0;
let insertedId;
try {
  const initial = await waitFor(() => true, "first live result");
  console.log(`subscribed: live, ${initial.length} registration rows`);

  const t0 = performance.now();
  const res = await fetch(`${base}/api/registrations/example`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  const inserted = await res.json();
  insertedId = inserted.id;
  console.log(`inserted via POST /api/registrations/example -> ${res.status} ${inserted.id}`);
  const after = await waitFor((rows) => rows.some((r) => r.id === insertedId), "insert event");
  console.log(`PASS live insert event received in ${Math.round(performance.now() - t0)} ms (rows ${initial.length} -> ${after.length})`);

  const t1 = performance.now();
  await pool.query("DELETE FROM registrations WHERE id = $1 AND source = 'dashboard-demo'", [insertedId]);
  const cleaned = await waitFor((rows) => !rows.some((r) => r.id === insertedId), "delete event");
  console.log(`PASS live delete event received in ${Math.round(performance.now() - t1)} ms (rows back to ${cleaned.length}); test row removed`);
} catch (err) {
  exitCode = 1;
  console.error("FAIL", err.message);
  if (insertedId) await pool.query("DELETE FROM registrations WHERE id = $1 AND source = 'dashboard-demo'", [insertedId]).catch(() => {});
} finally {
  realtime.close();
  await pool.end();
}
process.exit(exitCode);
