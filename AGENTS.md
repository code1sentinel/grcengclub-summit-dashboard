# Project rules

This starter kit is a shared private repo. Andre works in Cursor; Grace works in Claude Code. Both should follow this file. Claude Code users: `CLAUDE.md` exists only to point here.

## What this is

A learner-friendly dashboard for the **GRC Engineering Club Summit 2027** (March 2027, US Eastern). The Google Sheet is the single source of truth. This repository is a starter, not a finished black box: Grace should be able to run it, change it, and extend it with Claude Code.

The exact event date is **not confirmed**. The workbook uses **15 March 2027 as an EXAMPLE PLACEHOLDER** so “days to event” and due-date formulas have a date to work with. Do not present that day as the real date. Change Config cell `B6` once the date is confirmed; milestone and task due dates are offsets from that cell.

## Non-negotiables

- **Never commit secrets.** No API keys, tokens, Slack incoming webhook URLs, or shared secrets in any file, commit, or PR. Use Apps Script Script Properties (and, locally, ignored `.env` files) instead. Placeholders only, in comments or docs.
- **Never commit real attendee personal data.** Names, emails, employers, or anything that identifies a real registrant or speaker must not land in git, in `template/csv/`, or in `web-app/data/`. Example rows must stay clearly labelled `EXAMPLE DATA` and use `@example.com`.
- **Do not “Publish to web” a sheet that contains real personal data.** Publishing makes it public. Only non-sensitive aggregates may be published. The optional web app is allowed to read published CSV URLs, and it warns about this in `web-app/config.js` and on the page.
- **Do not invent the confirmed event date.** Keep it as an editable placeholder until Grace or Andre provide it.
- **Do not contact Grace, post externally, or push to a remote unless a human has explicitly asked you to.** This kit is initialised as a local git repo with no remote.

## Architecture

```
Google Form / registration tool
        │  (Apps Script stubs or Zapier — not wired until tools are known)
        ▼
Google Sheet  ←── source of truth (imported from template/summit-dashboard-template.xlsx)
        │
        ├── Summary / KPI formulas (headline IDs chosen on Config)
        ├── Looker Studio (no-code dashboard, see looker-studio/SETUP.md)
        ├── Optional web app (web-app/, reads published CSVs or bundled examples)
        └── Weekly Slack summary (Apps Script, webhook from Script Properties)

Optional Node app (app/), an extra path, not a replacement:
template/csv (EXAMPLE rows) ──seed──▶ Neon Postgres ──▶ Express KPI API ──▶ dashboard page
                                          └── Neon Realtime (sealed query) ──▶ live registration updates
```

Rebuild the `.xlsx` and the example CSVs from one place:

    python3 scripts/build_template.py

Edit `scripts/sample_data.py` or the builder, then rerun. Do not hand-edit the generated CSVs if you can avoid it; they will be overwritten.

## Workbook conventions

Tabs, in order: `Config`, `Summary`, `Timeline`, `Speakers`, `Agenda`, `Registrations`, `Sponsors`, `Budget and tasks`, `Post-event`.

- Banner row 1 on every tab says EXAMPLE DATA.
- Headers are row 3 on most tabs (Config and Summary are slightly different — see the builder). Data on Timeline / Speakers / Agenda / Registrations / Sponsors starts at row 4.
- **Budget and tasks** holds three side-by-side tables:
  - Budget `A–H`, totals on row 5, data `A6:H50`. Remaining in column F is a formula.
  - Tasks `J–R`, data `J6:R60`. `N` = days before event, `O` = due date (`Config!B6 - N`), `P` = overdue flag.
  - Risks `S–Y`, data `S6:Y40`. Status is column `X`.
- Prefer formulas (`COUNTIF`, `SUMIF`, `INDEX`/`MATCH`) over typed totals. Gray cells are formulas; blue-tinted cells are inputs.
- Headline KPIs are Config `B14:B18` (KPI IDs). The Summary tab looks them up from the catalog starting at `A14`. Leave a headline cell blank to show fewer than five numbers. Adding a metric means a new catalog row plus, if useful, a Config dropdown entry. See `GUIDE_REBUILD_WITH_CLAUDE_CODE.md`.
- Time zone default: `America/New_York`. Currency default: USD, clearly labelled as example.
- Speaker pipeline: Proposed → Under review → Accepted → Confirmed. Declined and Withdrawn are out of the pipeline.
- Sponsor revenue counts **Amount committed** on **Committed** rows only.
- Agenda “planned slots” exclude Break and Housekeeping. Unfilled is the empty-slot KPI; Tentative is separate.
- Post-event data in the template is simulated. Keep it labelled until the summit has happened.

Formulas use direct `Config!$B$n` references so they still work if named ranges drop when the file is imported into Google Sheets.

## Apps Script

- `apps-script/Code.gs` — `handleSpeakerFormSubmit` (Google Form → Speakers) and `doPost` (generic registration webhook). Both are stubs with documented field maps.
- `apps-script/WeeklySlackSummary.gs` — reads headline rows, posts to `SLACK_WEBHOOK_URL`. `DRY_RUN` defaults to true (anything other than the string `false` is a dry run). Run `dryRunWeeklySummary` before sending anything.
- `apps-script/appsscript.json` — timezone `America/New_York`.
- Keep column maps in `Code.gs` in sync with the template if you insert columns.

## Web app

- Static: `index.html`, `styles.css`, `app.js`, `config.js`. No build step, no npm package.
- Serve it locally with `python3 -m http.server 8000` from `web-app/` (opening the file as `file://` will fail CSV fetches).
- `config.js` URLs stay empty unless a published sheet is intentionally used, and only for non-sensitive tabs.

## Node app on Neon (`app/`)

- Run it: `npm install`, then `npm run db:setup`, `npm run build` and `npm start`, and open http://localhost:3000. Check it with `npm run test:kpis`, `npm run test:realtime` and `npm run test:e2e`.
- Env: `.env.local` (gitignored) holds `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_REALTIME_URL` and `NEON_REALTIME_SECRET`. Names only are in `.env.example`. Grace needs her own Neon sign-in (`npx neon@latest login`, then `npx neon@latest env pull`) or the values from Andre. **Never** print, commit or paste these values.
- `neon.ts` declares the services (Postgres plus `preview.realtime`). `.neon` (gitignored) links the folder to project `muddy-water-85297353`, branch `production`.
- Schema changes go in a new file in `app/db/migrations/` (for example `002_add_x.sql`). Never edit an applied migration. Migrations and the seed use the direct URL; the app uses the pooled URL.
- KPI definitions in `app/server/queries.mjs` must match the Summary formulas in `scripts/build_template.py`. `npm run test:kpis` checks this.
- The Realtime secret is server-only. The browser gets only a sealed query from `POST /api/live/registrations`. Keep names and emails out of live queries.
- No login yet, and it only listens on 127.0.0.1. Don't host it or load real attendee data until auth and viewers are decided (see `docs/adr/0001-neon-postgres-and-realtime.md`).
- No new outbound calls without an ADR in `docs/adr/`. No AI keys anywhere.
- Design: the official Club guide wins ([GRCEngClub/design-system](https://github.com/GRCEngClub/design-system) `BRAND.md`). `docs/DESIGN.md` restates it for this app, including 1080p screen-share deviations (less orange, larger captions, raised muted grey). Self-hosted Inter, Lucide without icon wells, no emoji, 12px cards with no shadow, 8px buttons with the official orange CTA glow.

## Git workflow (shared repo)

- Default branch: `main`.
- Small pull requests, one concern each. Use the PR template.
- Do not force-push `main`.
- Pull before you branch. Wait for review before merging unless the owner says otherwise.
- More detail for Claude Code users is in `docs/USING_WITH_CLAUDE_CODE.md`.

## Style

- Write for a learner: short sentences, copy-paste prompts, “what you should see”, and a common fix.
- The summit is a GRC Engineering Club event. The official Club brand guide wins; `docs/DESIGN.md` restates it. Don't invent other colours. The Club logo lives at `app/client/public/logo.jpeg` (nav + favicon); do not hotlink it. The neon brand mark is cover-only and is not repeated on the dashboard.
- Fictional people only, and obviously so (`@example.com`).
- British or American spelling is fine; be consistent within a file. The existing kit uses a mix that leans British in the docs (“organisation”, “programme”) and US date order in ISO (`YYYY-MM-DD`).

## What to read next

- `README.md` — overview, architecture diagram, 30-minute setup, open questions.
- `GUIDE_REBUILD_WITH_CLAUDE_CODE.md` — rebuild and customise the kit step by step, plus a prompt library.
- `docs/USING_WITH_CLAUDE_CODE.md` — install Claude Code, clone, branch, PR, conflicts.
- `docs/WHAT_I_NEED_FROM_GRACE.md` — checklist before connecting real data.
- `looker-studio/SETUP.md` — no-code dashboard on the Sheet.
- `docs/DESIGN.md` and `docs/adr/` — the Node app's design direction and decision records.
