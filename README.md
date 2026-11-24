# Summit dashboard starter

A starter kit for a **GRC Engineering Club Summit 2027** dashboard. It is meant to be extended, not treated as a finished black box.

The Google Sheet is the single source of truth. You get a workbook with example data, formula-driven headline numbers, Apps Script stubs for a speaker form and a registration webhook, a weekly Slack summary (dry-run by default), a Looker Studio setup guide, and a small optional web page. A step-by-step guide shows how to rebuild and customise all of it with Claude Code.

The summit is in **March 2027**. The exact day is not confirmed. The template uses **15 March 2027 as a placeholder** so “days to event” can calculate. Change it on the Config tab when you know the real date.

All people, organisations and figures in the template are **fictional** and labelled **EXAMPLE DATA**. Emails use `example.com`.

## What’s in this folder

| Path | What it is |
| --- | --- |
| `template/summit-dashboard-template.xlsx` | The workbook you import into Google Sheets. Real formulas, not just values. |
| `template/csv/` | One CSV per tab (Budget, Tasks and Risks are also split out from the single “Budget and tasks” tab). |
| `apps-script/` | Feed stubs and the weekly Slack summary, plus a manifest. |
| `looker-studio/SETUP.md` | How to point Looker Studio at the Sheet. |
| `web-app/` | Optional static dashboard. No build step. |
| `app/` | Optional Node app on Neon Postgres with live updates (Neon Realtime). See below. |
| `neon.ts`, `.env.example` | Neon config and the env var names the Node app needs. |
| `docs/adr/` | Decision records, including why the Node app calls Neon. |
| `GUIDE_REBUILD_WITH_CLAUDE_CODE.md` | Rebuild and extend the kit yourself, with copy-paste prompts. |
| `AGENTS.md` | Project rules for Cursor and Claude Code. |
| `docs/USING_WITH_CLAUDE_CODE.md` | Clone, branch, pull requests, and what never goes in the repo. |
| `docs/WHAT_I_NEED_FROM_GRACE.md` | Checklist before connecting real data. |
| `docs/GRACE_SETUP.md` | Step-by-step setup for Grace: clone, env, run the Node app, tests, and how we collaborate. |
| `scripts/build_template.py` | Rebuilds the `.xlsx` and the example CSVs from `scripts/sample_data.py`. |

## How the pieces fit together

```mermaid
flowchart LR
  Form["Speaker form"] -->|Apps Script stub or Zapier| Sheet["Google Sheet\nsource of truth"]
  Reg["Registration tool\nEventbrite, Luma, Tito, …"] -->|doPost stub or Zapier| Sheet
  Sheet --> Summary["Summary tab\nKPI formulas"]
  Sheet --> Looker["Looker Studio\nno-code dashboard"]
  Sheet --> Web["Optional web app"]
  Summary --> Slack["Weekly Slack summary\nwebhook in Script Properties"]
```

The feeds are stubs on purpose: the live tools are still an open question. Do not wire real personal data into the Sheet until you have decided who can see it.

## 30-minute setup

Do this against the example data first. Leave real registrations and speaker emails for later.

1. **Copy the workbook into Google Sheets (about 5 minutes).** Upload `template/summit-dashboard-template.xlsx` to Google Drive, open it with Google Sheets, and File → Save as Google Sheets (or let Drive convert it). Glance at Config: event name, the placeholder date, targets, and the five Headline KPI IDs. Change a target or a headline ID and confirm the Summary tab follows.

2. **Walk the tabs (about 8 minutes).** Timeline due dates should move if you change the event date. Speakers has a pipeline and bio / headshot / slides flags. Agenda has a few Unfilled slots on purpose. Registrations, Sponsors, and Budget and tasks are all example rows. Post-event is simulated — read the banner and then ignore the numbers until after the summit.

3. **Optional: paste in Apps Script (about 8 minutes).** Extensions → Apps Script. Copy `apps-script/Code.gs`, `WeeklySlackSummary.gs` and, if you use the Apps Script CLI later, `appsscript.json`. In Project Settings → Script Properties, add `DRY_RUN` = `true`. Do **not** paste a Slack webhook into the code. Run `dryRunWeeklySummary` and read the log. You should see the headline numbers in a draft message, and nothing should be posted.

4. **Optional: preview the web page (about 5 minutes).** In a terminal: `cd web-app && python3 -m http.server 8000`, then open `http://localhost:8000`. You should see the same headline numbers and a clear EXAMPLE DATA banner. Leave `config.js` URLs empty.

5. **Optional: skim Looker Studio (about 4 minutes).** Follow `looker-studio/SETUP.md` far enough to know you can attach the Sheet later. You do not have to finish a report today.

6. **Stop before live data.** Read `docs/WHAT_I_NEED_FROM_GRACE.md` and the open questions below. Do not publish the Sheet to the web, and do not connect a real registration export, until those are answered.

To rebuild the example workbook after you change sample data:

```bash
python3 scripts/build_template.py
```

## Optional: the Node app on Neon

If you are Grace, start with [`docs/GRACE_SETUP.md`](docs/GRACE_SETUP.md) — a step-by-step from accepting the GitHub invite to running the dashboard, running the tests, and opening a pull request.

This is an extra path. The Google Sheet stays the source of truth, and nothing above changes. The Node app shows the same numbers from a Neon Postgres database, in the GRC Engineering Club brand. A new registration appears on the page live, with no reload.

![Node app on Neon](docs/screenshot-neon.png)

You need Node 22.18 or newer, and the Neon env vars in `.env.local`. There are two ways to get them:

- **Ask Andre** for the values, and paste them into `.env.local` using `.env.example` as the template. Don't paste them into Slack in public channels, PRs or commits.
- **Use your own Neon sign-in.** Andre adds you to the Neon org, then you run `npx neon@latest login` and `npx neon@latest env pull` in this folder. That writes `.env.local` for you.

Then:

```bash
npm install
npm run db:setup      # creates the tables and loads the EXAMPLE rows (safe to rerun)
npm run build
npm start             # http://localhost:3000
```

What you should see: the dashboard with "Example data" and a **Live** pill in the top right. Click **Add example registration**. The Registrations number goes up by one, and the chart and a toast update without a reload.

Checks:

```bash
npm run test:kpis       # every KPI endpoint, compared with the workbook's Summary tab
npm run test:realtime   # subscribes, inserts a registration through the app, waits for the live event, cleans up
npm run test:e2e        # opens the page in Chrome, clicks the button, checks the live update, saves docs/screenshot-neon.png
```

The `days_to_event` and "last 7 days" checks use today's date, so they drift from the frozen Summary.csv over time. That's expected.

Common fixes:

- `Missing environment variable` means `.env.local` is missing or incomplete. Compare it with `.env.example`.
- The pill stays on Connecting: open the page at `http://localhost:3000`, not `127.0.0.1` with a different port. Realtime only accepts the allowed origins (`http://localhost:3000` and `http://127.0.0.1:3000`).
- The first load is slow: the free Neon compute sleeps when idle and takes a moment to wake.
- Seed refuses a row: it only loads rows labelled `EXAMPLE DATA` with `@example.com` emails. That's on purpose.

How it's built: Express serves JSON KPI endpoints (`app/server/queries.mjs`) and the Vite-built page (`app/client/`). Realtime uses a sealed query from `POST /api/live/registrations`, and the secret stays on the server. The design follows `docs/DESIGN.md`. The app has no login and only listens on localhost. Read `docs/adr/0001-neon-postgres-and-realtime.md` before hosting it anywhere.

## Privacy

- Example data is fictional. Treat it as a layout, not as a real attendee list.
- Real attendee names, emails and other personal data must not be committed to this repo, and must not be published to the web.
- Slack webhooks, API keys and shared secrets live in Apps Script Script Properties (or a local `.env` that `.gitignore` already excludes), never in a file in git.
- “Publish to web” is public. The optional web app will only be safe if it reads aggregate or non-personal tabs.

## Open questions

These answers change how you finish the kit. A checklist is in `docs/WHAT_I_NEED_FROM_GRACE.md`.

1. **Which tools** will you use for speakers, registrations and sponsors?
   - A Google Form for speakers can use `handleSpeakerFormSubmit` almost as-is; rename the form questions to match `FORM_SPEAKER_FIELDS` in `Code.gs`.
   - Eventbrite, Luma, Tito or similar can POST JSON to `doPost`, or a Zapier/Make scenario can append rows instead. The field map in `Code.gs` is a starting point — extend it once you have a sample payload.
   - Sponsors might stay manual on the Sponsors tab, which is fine.

2. **Who views the dashboard** — the organising team, sponsors, or the public?
   - Team only: keep the Sheet private and use Looker Studio with restricted sharing, or the Slack summary. Skip “Publish to web”.
   - Sponsors: share a filtered Looker Studio report (pipeline totals, not unannounced conversations) or a copy of the Sponsors + Agenda tabs. Still no attendee PII.
   - Public: only aggregates (counts, a published agenda). Never a live Registrations tab.

3. **Which 3 to 5 numbers** do you check most often?
   - The defaults are registrations vs target, confirmed speakers vs target, sponsor amount vs target, overdue milestones, and unfilled agenda slots.
   - Change Config cells `B14:B18` to any KPI ID on the Summary catalog. Leave a cell blank if you only want three or four. The web app and the Slack summary follow those cells.

## What this kit is not

It is not already connected to a live form, a ticketing tool, or Slack. It is not a production attendee database. It is not a substitute for deciding who is allowed to see personal data.
