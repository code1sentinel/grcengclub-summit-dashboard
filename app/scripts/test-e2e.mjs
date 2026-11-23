// Browser test with Playwright: open the dashboard, wait for Realtime to go live,
// click "Add example registration", and check the page updates without a reload.
// Saves docs/screenshot-neon.png. Uses a local Chrome (set CHROME_PATH if it lives elsewhere).
import { chromium } from "playwright-core";
import { createPool } from "../db/pool.mjs";
import { loadEnv } from "../env.mjs";
import { fileURLToPath } from "node:url";

const base = process.env.APP_URL ?? "http://localhost:3000";
const shot = fileURLToPath(new URL("../../docs/screenshot-neon.png", import.meta.url));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const hosts = new Set();
page.on("request", (r) => hosts.add(new URL(r.url()).host));
page.on("websocket", (ws) => hosts.add(new URL(ws.url()).host));
const regValue = () => page.locator("#kpi-registrations .kpi-value").innerText();

let exitCode = 0;
try {
  await page.goto(base);
  await page.waitForFunction(() => document.getElementById("live-pill").dataset.state === "live", null, { timeout: 30000 });
  await page.waitForFunction(() => typeof window.__liveRegistrations === "number");
  const beforeRows = await page.evaluate(() => window.__liveRegistrations);
  const beforeKpi = await regValue();
  console.log(`page live: pill="${await page.locator("#live-text").innerText()}", live rows=${beforeRows}, registrations KPI="${beforeKpi.replace(/\s+/g, " ")}"`);

  const t0 = Date.now();
  await page.click("#add-registration");
  await page.waitForFunction((n) => window.__liveRegistrations === n + 1, beforeRows, { timeout: 30000 });
  await page.waitForFunction((v) => document.querySelector("#kpi-registrations .kpi-value").innerText !== v, beforeKpi, { timeout: 15000 });
  const afterKpi = await regValue();
  console.log(`PASS clicked "Add example registration": live rows ${beforeRows} -> ${beforeRows + 1}, KPI "${beforeKpi.replace(/\s+/g, " ")}" -> "${afterKpi.replace(/\s+/g, " ")}" in ${Date.now() - t0} ms, no reload`);
  console.log(`toast: "${await page.locator("#toast").innerText()}"`);
  console.log(`hosts contacted by the browser: ${[...hosts].join(", ")}`);
} catch (err) {
  exitCode = 1;
  console.error("FAIL", err.message);
} finally {
  // Remove the demo rows this test created, then take the screenshot of the clean state.
  const pool = createPool(loadEnv().databaseUrl, 1);
  const { rowCount } = await pool.query("DELETE FROM registrations WHERE source = 'dashboard-demo' AND id LIKE 'RG-X%'");
  await pool.end();
  console.log(`cleanup: removed ${rowCount} demo registration(s)`);
  await page.waitForFunction(() => document.querySelector("#kpi-registrations .kpi-value").innerText.startsWith("92"), null, { timeout: 15000 }).catch(() => {});
  await page.mouse.move(0, 0);
  await page.evaluate(() => { document.getElementById("toast").hidden = true; });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: shot, fullPage: true });
  console.log(`screenshot: docs/screenshot-neon.png`);
  await browser.close();
}
process.exit(exitCode);
