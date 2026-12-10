# Setup guide for Grace

This is a step-by-step walkthrough for getting the **GRC Engineering Club** Summit dashboard running on your computer, and for working on it with Andre.

Andre uses Cursor. You use Claude Code. The shared project rules live in `AGENTS.md`. A short `CLAUDE.md` file points at that, so Claude Code picks up the same rules automatically.

The summit is in **March 2027**. The exact day is not confirmed yet. The example data uses **15 March 2027** only so “days to event” can calculate. That is a placeholder, not the real date.

All people and figures you will see at first are fictional and labelled **EXAMPLE DATA**. Emails use `example.com`.

> The repository is [code1sentinel/grcengclub-summit-dashboard](https://github.com/code1sentinel/grcengclub-summit-dashboard) (private). Start on the `neon-app` branch unless Andre has told you the dashboard is already on `main`.

---

## 1. Prerequisites

You will need:

1. **A GitHub account**, with the email address Andre should invite.
2. **Git** on your computer. On a Mac, installing the Xcode command-line tools is usually enough: `xcode-select --install`. On Windows, use the installer from [git-scm.com/downloads](https://git-scm.com/downloads).
3. **Node.js 22.18 or newer.** In a terminal, run `node -v`. You should see `v22.18` or a later version (for example `v22.19` or `v24`). If the command is missing or the version is older, install a current 22 or 24 release from [nodejs.org](https://nodejs.org).
4. **Claude Code**, signed in with the Claude account that holds your subscription. Follow the current install guide at [https://code.claude.com/docs](https://code.claude.com/docs). If a `claude` command is not found after install, close the terminal and open a new one.
5. **Google Chrome**, if you want to run the browser test in step 7. The test looks for Chrome on your machine.

You do not need to be a software engineer to follow this. When a command is shown in a box, paste it into a terminal in the project folder and press Enter.

---

## 2. Accept the invite and clone the repository

Andre has created the private repository [https://github.com/code1sentinel/grcengclub-summit-dashboard](https://github.com/code1sentinel/grcengclub-summit-dashboard) and will invite you to it (the invite goes to gracemichaels.adjeli@gmail.com). GitHub will email you, and the invite also appears at [github.com/notifications](https://github.com/notifications). Accept it, then open the repository page while you are signed in. If you see a 404, the invite has not been accepted yet or is still on its way.

In a terminal:

```bash
git clone https://github.com/code1sentinel/grcengclub-summit-dashboard.git
cd grcengclub-summit-dashboard
git checkout neon-app
```

The first time you clone a private repo, GitHub will ask you to sign in. A personal access token or GitHub’s credential helper is fine. Do not paste a token into any file in this project.

SSH also works if you already use it.

`neon-app` is the branch that currently has the Node dashboard. If Andre has already merged that work into `main`, you can skip the `git checkout neon-app` line and stay on `main`.

---

## 3. Open the project in Claude Code

Open the folder you just cloned — the one that contains `README.md`, `AGENTS.md` and `CLAUDE.md` — in Claude Code (File → Open folder, or run `claude` from that directory, depending on your install).

Claude Code should notice `CLAUDE.md`, which tells it to follow `AGENTS.md`. If you want to be sure it has read the rules before it changes anything, ask:

> Please read AGENTS.md and README.md and summarise the rules that apply before you change anything.

A longer Claude Code walkthrough, including a first exploratory prompt and how to resolve a git conflict, is in `docs/USING_WITH_CLAUDE_CODE.md`.

---

## 4. Get the database values and create `.env.local`

The app reads its database settings from a local file named `.env.local`. That file is gitignored on purpose. **Never commit it, and never paste its contents into Slack, email, a pull request, or a chat with Claude Code.** Claude can use the file on disk without you pasting the values.

The names you need are listed in `.env.example`:

- `DATABASE_URL` — pooled connection string, used by the app
- `DATABASE_URL_UNPOOLED` — direct connection string, used by migrations and the seed script
- `NEON_REALTIME_URL` — Realtime WebSocket URL (`wss://…`). Safe for the browser
- `NEON_REALTIME_SECRET` — Realtime secret. Server only
- `NEON_BRANCH=production`
- `PORT=3000`

There are two ways to fill those in. Andre will tell you which one to use.

### Option A — your own Neon sign-in

Andre adds you to the Neon organisation (`org-ancient-bar-08703416`) and the project `muddy-water-85297353` (named **Summit**), on the `production` branch.

In the project folder, sign in (a browser window will open; finish the sign-in there):

```bash
npx neon@latest login
```

Then pull the values into `.env.local`:

```bash
npx neon@latest env pull --project-id muddy-water-85297353 --branch production
```

The `--project-id` and `--branch` flags matter because the local project link (`.neon`) is not in the repository. Open `.env.local` only to confirm the names above are filled in. Do not copy the values out of the file.

### Option B — Andre shares the values privately

Andre sends you the values through a **password manager share** (for example 1Password or Bitwarden). This should not go through a Slack channel, a plain-text email, or the repository.

In the project folder:

```bash
cp .env.example .env.local
```

Open `.env.local` and paste the four secret values into the matching lines. Leave `NEON_BRANCH=production` and `PORT=3000` as they are. Save the file.

---

## 5. Install, migrate and seed (example data only)

Still in the project folder:

```bash
npm install
npm run db:setup
```

`npm run db:setup` creates the tables and loads the example rows. It is safe to rerun. It only loads rows labelled `EXAMPLE DATA` with `@example.com` emails. That is on purpose.

What you should see, in outline:

- packages installing, then a prompt back in the folder
- migration lines such as `applied 001_…sql` or `skip … (already applied)`, ending with `migrations up to date`
- seed lines such as `seeded registrations  … rows`, ending with `seed complete (EXAMPLE DATA only)`

If seed refuses a row, the row was not labelled as example data. Do not bypass that check.

(`npm run db:setup` is the combination of `npm run db:migrate` and `npm run db:seed`. You only need the combined command.)

---

## 6. Run the app locally and open the dashboard

```bash
npm run build
npm start
```

(`npm run dev` does the same two steps in one go.)

What you should see in the terminal:

```text
Summit dashboard on http://localhost:3000 (EXAMPLE DATA)
```

Leave that terminal running. In your browser, open [http://localhost:3000](http://localhost:3000).

What you should see on the page:

- the **GRC Engineering Club** logo and wordmark, an **anti checkbox summit** title, and an **Example data** banner
- a **Live** pill in the top right (it may say Connecting for a few seconds if the database is waking up)
- headline numbers, including registrations at **92 of 300** on a fresh seed
- a button labelled **Add example registration**

Click that button. The Registrations number should go up by one, and the chart and a toast should update without you reloading the page.

Use `http://localhost:3000` (or `http://127.0.0.1:3000`). Other ports will not get live updates — see step 10.

---

## 7. Run the tests

Keep the app running from step 6. Open a **second** terminal in the same project folder.

### KPI check

```bash
npm run test:kpis
```

This calls the app’s KPI endpoints and compares them with the template spreadsheet’s Summary tab (`template/csv/Summary.csv`).

What passing looks like: a `GET /api/health` line, a list of checks each starting with `PASS`, and a final line:

```text
All KPI checks passed
```

Two checks — `days_to_event` and `registrations_last_7d` — use today’s date, so they can drift from the frozen Summary snapshot over time. If only those two show `FAIL` and the rest pass, the install is still fine.

### Realtime check

```bash
npm run test:realtime
```

This subscribes to live registration changes, inserts one example row through the app, waits for the live event, then deletes the test row and waits for that event too.

What passing looks like (the times and ids will differ):

```text
subscribed: live, … registration rows
inserted via POST /api/registrations/example -> 200 RG-X…
PASS live insert event received in … ms
PASS live delete event received in … ms (rows back to …); test row removed
```

### Browser check

```bash
npm run test:e2e
```

This opens the page in Chrome, waits for the Live pill, clicks **Add example registration**, checks that the page updates without a reload, removes the demo row, and saves `docs/screenshot-neon.png`.

What passing looks like (numbers and times will differ):

```text
page live: pill="Live", live rows=…, registrations KPI="92 of 300"
PASS clicked "Add example registration": live rows … -> …, KPI "92 of 300" -> "93 of 300" in … ms, no reload
cleanup: removed … demo registration(s)
screenshot: docs/screenshot-neon.png
```

If Chrome is not at the default path the script expects (`/usr/bin/google-chrome`), point it at your install first. On a Mac that is often:

```bash
export CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
npm run test:e2e
```

Do not commit the screenshot unless you meant to update it.

---

## 8. Day-to-day workflow

Do this for every change, including small ones.

1. **Pull the latest.** If the dashboard still lives on `neon-app`, use that name in place of `main` until Andre says otherwise.

   ```bash
   git checkout main
   git pull origin main
   ```

2. **Create a new branch** with a short, descriptive name.

   ```bash
   git checkout -b change/a-short-description
   ```

3. **Ask Claude Code to do one thing.** A typo, a wording change, a headline swap, a small UI fix. Resist “while you’re here” extras; they make review harder.

4. **Ask Claude to test it.** For a Node app change, that means the app is running and the commands from step 7 have been run if they are relevant. Ask it to summarise what it ran and what it saw.

5. **Open a pull request** against `main` (or against `neon-app` if that is still the working branch — Andre will say which). You can do this on GitHub.com, or ask Claude to use `gh pr create` if the GitHub CLI is installed and signed in. Fill in the pull request template: what changed, how it was tested, and the checklist (example data still labelled, no secrets, no real attendee data).

6. **Wait for review.** Push any follow-up fixes to the **same branch**. Do not merge the pull request yourself. Andre reviews, and nothing is merged until he says so.

More detail, including how to resolve a conflict, is in `docs/USING_WITH_CLAUDE_CODE.md`.

---

## 9. Ground rules

- The name is always exactly **GRC Engineering Club**.
- **No real attendee data** anywhere public, and none committed to git. Names, emails, employers, or anything that identifies a real registrant or speaker must not land in the repo, in `template/csv/`, or in a pull request. Example rows stay labelled `EXAMPLE DATA` and use `@example.com`.
- **Never commit `.env.local` or any keys.** No API keys, tokens, Slack webhook URLs, or shared secrets in any file, commit, or PR. Do not paste them into Slack, email, or chat.
- **No new outbound calls** (a new external service the app talks to) without a short decision record in `docs/adr/`. The Neon calls are already recorded in `docs/adr/0001-neon-postgres-and-realtime.md`. No AI keys anywhere.
- **UI changes** follow the brand guide in `docs/DESIGN.md` and the Mobbin layout references listed there (screens also live in `docs/design-refs/`). Inter only, self-hosted; Lucide icons; no emoji; 12px cards with no shadow; 8px buttons. Do not invent other colours. The Club logo is `app/client/public/logo.jpeg` (nav + favicon); do not hotlink it.
- The app has **no login** yet and only listens on your machine (`127.0.0.1`). Do not host it, and do not load real attendee data into Neon, until authentication and who may see personal data are decided.
- **Do not invent the confirmed event date.** Keep 15 March 2027 as an editable placeholder until you or Andre provide the real one.
- **Nobody merges without Andre’s say-so.**

---

## 10. Troubleshooting

**`Missing environment variable`, or a message that the env is not injected.**  
`.env.local` is missing or incomplete. Compare the names in it with `.env.example`. You need `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_REALTIME_URL` and `NEON_REALTIME_SECRET`. Then rerun the command from the project folder so `node --env-file-if-exists=.env.local` can see the file.

**The Live pill stays on Connecting, or live updates never arrive.**  
Open the page at `http://localhost:3000` or `http://127.0.0.1:3000`. Realtime only accepts those two origins. If you change `PORT` to anything other than 3000, live updates will not work. If something else is already using port 3000, stop that process and keep `PORT=3000`.

**The first page load is slow, or a test times out on the first try.**  
The free Neon compute sleeps when idle and takes a moment to wake. Refresh once, or rerun the test.

**A connection error mentioning port 5432, or a timeout talking to Postgres on that port.**  
Some networks block 5432. This app uses the Neon serverless driver over port 443 on purpose, so it should not need 5432. If you see a 5432 error, you are probably not using the project’s usual start commands (`npm start`, `npm run db:setup`, and so on). Use those, and keep `DATABASE_URL` / `DATABASE_URL_UNPOOLED` as Neon gave them.

**`npm run test:kpis` (or the other tests) cannot reach the app.**  
The server from step 6 is not running. Start it with `npm start` in another terminal, wait until you see `Summit dashboard on http://localhost:3000`, then rerun the test.

**`npm run test:e2e` fails to launch the browser.**  
Chrome was not found. Set `CHROME_PATH` to your Chrome executable, as in step 7, and rerun.

**Seed refuses a row.**  
It only loads rows labelled `EXAMPLE DATA` with `@example.com` emails. That is a safety check. Do not turn it off.

**`git clone` or the repo page shows a 404.**  
Accept the GitHub invitation first, and make sure you are signed in as the account that was invited.

**You accidentally committed a secret or `.env.local`.**  
Do not just delete it in a later commit; the value is still in history. Tell Andre, rotate the value (Andre can do this in Neon), and follow GitHub’s guidance on removing sensitive data.

---

## 11. What I still need from you

These answers let us connect real tools later without putting personal data on the public internet. The full checklist is in `docs/WHAT_I_NEED_FROM_GRACE.md`. In short:

- The **confirmed event date**, plus **location** and whether the summit is one day or two. (15 March 2027 and the two-day agenda are examples only.)
- **Who views the dashboard** — organising team only, sponsors as well, or the public. This decides what can be shared and whether anything is published.
- The **3 to 5 numbers** you check most often, and the **real targets** you want. The defaults are registrations vs target, confirmed speakers vs target, sponsor amount vs target, overdue milestones, and unfilled agenda slots. The current figures (300 / 12 / $50,000 / 16) are examples.
- **Which tools** you will use for speaker proposals, registrations and sponsors (for example a Google Form, Eventbrite, Luma, Tito, or manual entry). A sample payload or column headers, with any real personal data removed, is enough to finish a feed.
- Whether you want a **weekly Slack summary**, which channel, and who will create the incoming webhook (the URL goes into Apps Script Script Properties, not into the repo).
- The **Google account** that will own the live Sheet, and who else should edit the Sheet vs only view the dashboard. The git repo should stay the template and the code, not a dump of live rows.
- Whether you **want the Node app at all**, or whether the Sheet and Looker Studio are enough. It is an extra path.
- Agreement that **real attendee names and emails will not be committed to git or published to the web**, and that webhook URLs and keys stay out of pull requests. If a public or sponsor-facing view is needed, it should be aggregate-only.
- If real registrations ever go into Neon, we first need a login on the app and a decision on who can see names and emails. Until then the database holds EXAMPLE rows only. Syncing Neon from a live Sheet would also need its own decision record.

You do not have to answer all of this before you run the example dashboard. Please do answer it before any real attendee list is imported.
