# Rebuild and customise this kit with Claude Code

This guide is for Grace (or anyone else) who wants to rebuild the dashboard from an empty folder, or to change a piece of the one already in this repo. You do not have to start from scratch — steps 2 onwards also work if you simply open this repository in Claude Code.

Each step has a goal, a prompt you can paste, what “it worked” looks like, and a common fix. Project rules live in `AGENTS.md`. For install, clone, branches and pull requests, use `docs/USING_WITH_CLAUDE_CODE.md`.

Work on a branch. Stay on example data until the checklist in `docs/WHAT_I_NEED_FROM_GRACE.md` is answered.

---

## Step 1 — Start from an empty folder (optional)

**Goal.** Recreate the skeleton of this kit so you understand every file, or practice on a copy.

**Prompt.**

```
Create a starter summit dashboard project in this empty folder for the GRC Engineering Club Summit 2027 (March 2027, US Eastern). The exact event date is not confirmed — use 15 March 2027 only as a clearly labelled EXAMPLE PLACEHOLDER.

The Google Sheet is the source of truth. I need:

- a Config tab, a Summary / KPI tab, and tabs for Timeline, Speakers, Agenda, Registrations, Sponsors, Budget and tasks, and Post-event
- an .xlsx built with openpyxl, with real formulas, plus CSVs
- Apps Script stubs for a Google Form speaker submission and a generic registration webhook, and a weekly Slack summary that reads the webhook URL from Script Properties, with dry-run on by default
- a Looker Studio setup note
- a tiny static web dashboard (no build step) that reads published CSV URLs from a config file or falls back to bundled example CSVs
- a learner README, this kind of rebuild guide, and AGENTS.md rules

All data must be labelled EXAMPLE DATA, with fictional people and @example.com emails. Never write API keys, tokens or webhook URLs into a file. Do not invent the confirmed event date. Do not use folder names dist, build, or out.

Follow AGENTS.md if it already exists in the parent kit I copied from.
```

**What you should see.** A folder tree close to this repository: `template/`, `apps-script/`, `web-app/`, `looker-studio/`, `docs/`, `scripts/`, plus `README.md` and `AGENTS.md`. The workbook should open, and Config should say the event date is a placeholder.

**If it did not work.** If the model starts inventing a “confirmed” date, stop it and paste the placeholder rule again. If it writes a webhook URL or an API key “as an example”, delete that value and insist on Script Properties and placeholders only. If it dumps everything into a `build/` or `dist/` folder, ask it to rename those directories (this repo avoids those names because they can be wiped in some environments).

If you are already in this repository, skip this step.

---

## Step 2 — The Sheet schema

**Goal.** Understand (or recreate) the tabs, columns, and which cells you are supposed to edit.

**Prompt.**

```
Read AGENTS.md and scripts/build_template.py. Explain the schema of each tab in the summit workbook: header rows, where data starts, which columns are inputs (blue) versus formulas (gray), and the three tables on Budget and tasks with their exact column letters.

Then check template/summit-dashboard-template.xlsx (or rebuild it with python3 scripts/build_template.py) and list any mismatch between the script and AGENTS.md. Do not change files unless you find a real mismatch, and if you do, fix it on this branch and tell me what you changed.
```

**What you should see.** A clear map, including:

- Config values in column B, event date in `B6`, headline KPI IDs in `B14:B18`.
- Timeline due date = event date minus “Days before event”; Overdue is a formula.
- Speakers pipeline and the Bio / Headshot / Slides columns.
- Agenda Unfilled vs Tentative vs Filled, with Break and Housekeeping excluded from planned slots.
- Budget `A–H` (remaining in F), Tasks `J–R` (due date O, overdue P), Risks `S–Y` (status X).

**If it did not work.** If Claude describes the wrong overdue column, point it at `AGENTS.md` and the formulas on the Summary tab (`tasks_overdue` uses `P6:P60`). Rebuild with `python3 scripts/build_template.py` rather than hand-editing the `.xlsx` if the two have drifted.

---

## Step 3 — KPI formulas and the headline picker

**Goal.** See how every headline number is calculated, and how to change which 3 to 5 are featured.

**Prompt.**

```
Walk me through the Summary tab. How do rows 6–10 look up the headline KPIs from Config B14:B18 and the catalog starting at A14? List every KPI ID, its formula, and a rough expected value against the example data (assume today is 23 November 2026 and the placeholder event date is 15 March 2027).

Then tell me, without editing yet, exactly which cells I would change to swap headline 5 from agenda_slots_unfilled to slides_outstanding.
```

**What you should see.** A catalog of IDs such as `registrations_vs_target`, `speakers_confirmed_vs_target`, `sponsors_vs_target`, `milestones_overdue`, `agenda_slots_unfilled`. Ratios should be values like 30.7% of the registration target (92 / 300), 8 / 12 confirmed speakers, $33,500 / $50,000 committed. Overdue milestones should be a small count (one, in the example, if “today” is 23 November 2026). The swap should be: Config `B18` → `slides_outstanding`.

**If it did not work.** If every headline says “Unknown KPI ID”, the ID does not match the catalog exactly (spelling and underscores matter). If days-to-event looks wild, check that Config `B6` is a real date, not text. If you imported the `.xlsx` into Google Sheets and named ranges vanished, the kit already uses `Config!$B$6` style references — say so, and don’t “fix” them into volatile named ranges unless you have confirmed they survived the import.

---

## Step 4 — Apps Script feeds

**Goal.** Install the stub form handler and the registration webhook without connecting live personal data.

**Prompt.**

```
Read apps-script/Code.gs and appsscript.json. Explain how to paste them into a Google Sheet, how to run setupFormTrigger, how FORM_SPEAKER_FIELDS maps to a Google Form, and how doPost maps a generic JSON payload from Eventbrite, Luma or Tito.

Write a fictional sample JSON payload I can use later, with @example.com emails only. Do not add any webhook URL, API key or secret to a file. Remind me where WEBHOOK_SHARED_SECRET belongs.
```

**What you should see.** Instructions to use Extensions → Apps Script, an explanation that `handleSpeakerFormSubmit` appends a Speakers row as Proposed, and that `doPost` appends a Registrations row. A sample JSON that uses only fictional fields. The shared secret belongs in Script Properties, and optionally in the header `X-Webhook-Secret`.

**If it did not work.** If the script cannot find a tab, the Sheet tab names must match exactly (`Speakers`, `Registrations`, and so on). If `onFormSubmit` never fires, you need the *installable* trigger from `setupFormTrigger`, and the form must be sending responses to this spreadsheet. If `doPost` always says unauthorized, `WEBHOOK_SHARED_SECRET` is missing from Script Properties, does not match, or was not sent.

---

## Step 5 — The weekly Slack summary

**Goal.** Get a draft of the Monday message without posting it.

**Prompt.**

```
Read apps-script/WeeklySlackSummary.gs. Tell me the exact Script Properties I need, the default for DRY_RUN, how to run dryRunWeeklySummary, and how to install the Monday 09:00 America/New_York trigger. Draft an example of the message using the example headline KPIs, but do not invent a webhook URL and do not write one into any file.
```

**What you should see.** Properties `SLACK_WEBHOOK_URL` and `DRY_RUN`. Anything other than the string `false` is a dry run, including “property not set”. A message that starts with the event name and lists the five headline numbers. A reminder to paste the webhook into Script Properties only.

**If it did not work.** If the log is empty, look under Executions in Apps Script and confirm you ran `dryRunWeeklySummary`, not only saved the file. If it posted to Slack accidentally, `DRY_RUN` was set to the string `false`; set it back to `true`, and rotate the webhook if the channel was the wrong one. If the message has blank values, the Summary formulas have not finished calculating, or you pointed the script at a copy of the Sheet that has no data.

---

## Step 6 — The optional web dashboard

**Goal.** View the example dashboard in a browser.

**Prompt.**

```
Show me how to run the optional web app in web-app/ with no build step. I want to use the bundled example CSVs, not a published Google Sheet. Warn me again about Publish to web and personal data. Then start (or tell me to start) python3 -m http.server 8000 from web-app/ and tell me what I should see at http://localhost:8000.
```

**What you should see.** A slim Example data note, lockup C, date/venue, a days-to-event number, and a disabled Register button until `registerUrl` is set. Programme, confirmed speakers (name and org) and sponsors by tier. Open `#admin` for pipeline metrics, the speaker pipeline, unfilled slots, registration trend, budget, tasks and risks. `config.js` should still have empty `registerUrl`, `googleAuth`, and `csvUrls`.

**If it did not work.** If the page is blank or shows a fetch error, you probably opened `index.html` as a `file://` URL. Use the local server instead. If the numbers are all zero, the CSVs in `web-app/data/` may be missing — run `python3 scripts/build_template.py` from the repo root. If the browser blocks the request, check you are really visiting `http://localhost:8000`.

---

## Step 7 — Add a new metric, end to end

**Goal.** Practice the full loop on something small, still with example data. This example adds “waitlisted registrations”.

**Prompt.**

```
Add a new KPI called registrations_waitlist: a count of Registrations rows whose Status is Waitlist.

Please do this end to end, on a new git branch, against example data only:

1. Add the metric to the Summary catalog in scripts/build_template.py (catalog_rows) with a COUNTIF formula, and rebuild the workbook with python3 scripts/build_template.py.
2. Make sure the Config headline dropdown still includes the new ID (it should pick up the catalog automatically).
3. Teach the optional web app (web-app/app.js) the same KPI ID, label and calculation.
4. Do not change the default headlines unless I ask.
5. Tell me how I can set headline 5 to registrations_waitlist by editing Config.
6. Summarise the files you changed and how you tested (including the example count you expect).

Do not touch real data, and do not put any secrets in files.
```

**What you should see.** A new catalog row `registrations_waitlist`. In the example data the count should be 3. After rebuild, the `.xlsx` and `template/csv/Summary.csv` should include it. The web app should be able to show it if you set Config headline 5 to that ID and reload. A short list of changed files.

**If it did not work.** If Summary shows a `#REF!` or zero, the `COUNTIF` range probably points at the wrong column (Status is column D, data from row 3 or 4 depending on the tab — the other registration KPIs already use `Registrations!D3:D5000`). If the web app does not know the ID, `app.js` is missing the catalog entry. If the `.xlsx` is stale, the rebuild did not run or you are looking at an older copy in Google Sheets — re-import or copy the new catalog row by hand.

After you are happy, open a pull request and wait for review (see `docs/USING_WITH_CLAUDE_CODE.md`).

---

## Step 8 — Swap in your real tools

**Goal.** Plan the wiring, without putting live personal data in git.

**Prompt.**

```
I now know my tools. Please propose a concrete mapping, but do not write secrets or real attendee data into any file.

Speaker tool: [describe it — e.g. a Google Form, and paste the question titles]
Registration tool: [Eventbrite / Luma / Tito / other — paste a redacted sample payload, emails replaced with example.com]
Sponsor tracking: [manual Sheet / a CRM / other]
Who can view the dashboard: [team / sponsors / public]
My headline KPIs: [list 3 to 5 IDs, or describe them]

Update the field maps in apps-script/Code.gs if the names differ, document any Zapier alternative, and list the exact Script Properties I must set. Keep DRY_RUN true. Tell me which example rows I should delete, and in what order, when I am ready to go live. Remind me what must never be committed or published to the web.
```

**What you should see.** A mapping table from your field names to the Sheet columns, a short list of code edits, and a go-live order (Config date and targets first, then clear example rows, then a test form submission, then a test registration, Slack still in dry-run, Looker Studio last). A privacy reminder.

**If it did not work.** If Claude asks to commit a live export “just to test”, say no and point at `AGENTS.md`. If the sample payload uses real emails, redaction is not finished — replace them with `example.com` before it is saved. If your tool cannot POST JSON, use the Zapier/Make path described in the comments at the top of `Code.gs` instead of forcing `doPost`.

---

## Reusable prompt library

Copy and adapt these. Add “Follow AGENTS.md. No secrets in files. Stay on example data unless I say otherwise.” at the top if the session is new.

**Explain a tab.**

```
Explain the [Timeline / Speakers / Agenda / …] tab as if I will edit it this afternoon. Which columns do I type in, which are formulas, and what happens if I change the placeholder event date on Config?
```

**Change a headline set.**

```
Set the five headline KPIs on Config to: [id1], [id2], [id3], [id4], [id5]. Leave the catalog as it is. Tell me what the Summary tab and the web app will show against the current example data.
```

**Add a milestone.**

```
Add a Timeline milestone: “[name]”, category [Speakers / Agenda / …], owner [fictional or real first name only], due [N] days before the event, status Not started. Keep it as an example row unless I say this is a real milestone. Rebuild if the sample data lives in scripts/sample_data.py.
```

**Fix a formula.**

```
The [KPI ID] value looks wrong. Here is what I expected: […]. Here is what I see: […]. Trace the formula from the Summary catalog to the source tab and fix the range or the criteria if needed. Show me the before and after.
```

**Dry-run Slack copy.**

```
Draft the weekly Slack message from the current headline KPIs (use the example numbers). Do not add a webhook URL anywhere. Suggest one sentence of context I might add for the team, as a comment, not in code.
```

**Looker Studio page.**

```
I have connected Looker Studio to the Google Sheet. Propose a single team-only page layout: scorecards for my headline KPIs, plus two charts. Call out any helper tab I should add because of the banner row or the Budget and tasks layout. Do not assume menu names that you are not sure of.
```

**Privacy review.**

```
Review the files I changed on this branch for accidental secrets, webhook URLs, or real personal data. List anything risky. Do not try to “clean history” yourself — just report it.
```

**Prepare a pull request.**

```
Summarise this branch for a pull request using .github/PULL_REQUEST_TEMPLATE.md. List how we tested. Confirm no secrets or real attendee data are included.
```

**Unresolved conflict.**

```
I have a git conflict in [filename] after rebasing onto main. Explain the two sides in plain language, propose a resolved version, and wait for me to accept it before running git add or git rebase --continue.
```
