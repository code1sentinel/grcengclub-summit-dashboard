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
- **Do not contact Grace or post externally unless a human has explicitly asked you to.**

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

- `apps-script/Code.gs` — `handleSpeakerFormSubmit` (Google Form → Speakers) and `doPost` (generic registration webhook). Both are stubs with documented field maps. `doPost` rejects the request if `WEBHOOK_SHARED_SECRET` is unset.
- `apps-script/WeeklySlackSummary.gs` — reads headline rows, posts to `SLACK_WEBHOOK_URL`. `DRY_RUN` defaults to true (anything other than the string `false` is a dry run). Run `dryRunWeeklySummary` before sending anything.
- `apps-script/appsscript.json` — timezone `America/New_York`.
- Keep column maps in `Code.gs` in sync with the template if you insert columns.

## Web app

- Static: `index.html`, `styles.css`, `brand.css`, `app.js`, `config.js`. No build step, no npm package. `brand.css` is a generated copy of `shared/brand.css`.
- Dual hash-routed views: **Public view** (`#public`, default — attendee-facing hero, published programme, confirmed speakers and sponsors) and **Admin view** (`#admin` — full organiser operations and pipeline metrics). The public header has no Admin toggle; organisers open `#admin` directly. Set `registerUrl` in `config.js` for the Register button.
- Serve it locally with `python3 -m http.server 8000` from `web-app/` (opening the file as `file://` will fail CSV fetches).
- `config.js` `googleAuth` (`clientId`, `spreadsheetId`) connects `#admin` privately via Google Identity Services OAuth + Sheets API v4 `values:batchGet`, requesting `Registrations!A3:H5000` only so columns `I` (`Attendee name`) and `J` (`Email`) are never downloaded. See `docs/GOOGLE_AUTH_SETUP.md`.
- Leave `config.js` `googleAuth`, `csvUrls`, and `registerUrl` empty in git to keep the default `EXAMPLE DATA` fallback; only use `csvUrls` for intentionally published non-sensitive aggregate/sanitised tabs. Set `registerUrl` to a public ticketing page when registration opens.

## Git workflow (shared repo)

- Default branch: `main`.
- Small pull requests, one concern each. Use the PR template.
- Do not force-push `main`.
- Pull before you branch. Wait for review before merging unless the owner says otherwise.
- PRs and pushes to `main` run `.github/workflows/ci.yml` (gitleaks, `scripts/validate.py`, example-email and empty-config gates including `registerUrl`, brand-token copies, fail-closed webhook check). `pages.yml` deploys the web app only after that CI job succeeds.
- More detail for Claude Code users is in `docs/USING_WITH_CLAUDE_CODE.md`.

## Style

- Write for a learner: short sentences, copy-paste prompts, “what you should see”, and a common fix.
- Brand tokens live in `shared/brand.css` (official `GRCEngClub/design-system` plus the 1080p exceptions in `docs/DESIGN.md`). After editing it, run `python3 scripts/sync_brand.py`. Do not add GRC Engineering Club logos or invented brand colours. The event name is enough.
- Fictional people only, and obviously so (`@example.com`).
- British or American spelling is fine; be consistent within a file. The existing kit uses a mix that leans British in the docs (“organisation”, “programme”) and US date order in ISO (`YYYY-MM-DD`).

## What to read next

- `README.md` — overview, architecture diagram, 30-minute setup, open questions.
- `docs/DESIGN.md` — 1080p exceptions; points at `shared/brand.css`.
- `GUIDE_REBUILD_WITH_CLAUDE_CODE.md` — rebuild and customise the kit step by step, plus a prompt library.
- `docs/GOOGLE_AUTH_SETUP.md` — connect Admin view (`#admin`) to a private Google Sheet via Google Sign-In.
- `docs/USING_WITH_CLAUDE_CODE.md` — install Claude Code, clone, branch, PR, conflicts.
- `docs/WHAT_I_NEED_FROM_GRACE.md` — checklist before connecting real data.
- `looker-studio/SETUP.md` — no-code dashboard on the Sheet.
