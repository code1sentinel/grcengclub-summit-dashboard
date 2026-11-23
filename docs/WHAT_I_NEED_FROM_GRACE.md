# What is needed from Grace before connecting real data

This is a checklist, not a request sent on Grace’s behalf. Nothing here should be used to contact her until Andre asks.

The starter kit runs on fictional example data today. These answers let someone (Grace, with Claude Code, or Andre) connect the real tools without painting personal data onto the public internet.

## Decisions

- [ ] **Confirmed event date.** The template uses 15 March 2027 as a placeholder only. Once the real date is known, it goes in Config cell `B6`. Timeline and task due dates are offsets from that cell.
- [ ] **Location and whether the event is one day or two.** The agenda is an example 2-day structure and can be cut down.
- [ ] **Who views the dashboard:** organising team only, sponsors as well, or the public. This decides whether Looker Studio stays private, whether anything is published to the web, and which columns are allowed on a shared view.
- [ ] **The 3 to 5 numbers Grace checks most.** Defaults are registrations vs target, confirmed speakers vs target, sponsor amount vs target, overdue milestones, and unfilled agenda slots. These are Config cells `B14:B18`.
- [ ] **Targets** she actually wants: registrations, confirmed speakers, sponsor revenue, planned session slots. The current figures (300 / 12 / $50,000 / 16) are examples.

## Tools

- [ ] **Speaker proposals.** Google Form, the existing speak page, email, something else? If it is a Google Form, we need the exact question titles (or a short export of one sample response, with any real personal data removed).
- [ ] **Registrations.** Eventbrite, Luma, Tito, a Google Form, or another tool? A sample webhook payload or a column header export, with personal data removed or fictionalised, is enough to finish the `doPost` map or a Zapier/Make scenario.
- [ ] **Sponsors.** A CRM, a spreadsheet, or manual entry on the Sponsors tab?
- [ ] **Slack.** Whether a weekly Monday summary is wanted, which channel, and who will create the incoming webhook (the URL goes into Apps Script Script Properties, not into the repo).

## Access

- [ ] The **Google account** that will own the live Sheet, the Apps Script project, and (if used) the Looker Studio report.
- [ ] Whether Grace is happy to keep the live Sheet in her Drive and treat this git repo as the template and the code, not as a dump of live rows.
- [ ] Who else on the team should be able to edit the Sheet, and who should only view the dashboard.

## Node app on Neon (optional)

- [ ] **Does Grace want the Node app at all,** or are the Sheet and Looker Studio enough? It's an extra path.
- [ ] **Neon access:** either Andre invites her to the Neon org so she can run `npx neon@latest login` and `npx neon@latest env pull`, or Andre gives her the `.env.local` values privately. Never share them in a PR or a public channel.
- [ ] **Real data in Neon:** if real registrations ever go into the database, we first need a login on the app and a decision on who can see names and emails. Until then it holds EXAMPLE rows only.
- [ ] **Sheet to Neon sync:** should the database follow the live Sheet (for example, an Apps Script push or a scheduled import)? That needs its own decision record.

## Privacy, before any export is pasted in

- [ ] Agree that **real attendee names and emails will not be committed to git** and will not be published to the web.
- [ ] If a public or sponsor-facing view is needed, agree which **aggregate-only** tabs or helper tabs it may use.
- [ ] Confirm that webhook URLs, API keys and shared secrets will live in Script Properties or Zapier, never in a pull request.

## After those answers

1. Replace the placeholder date and the example targets on Config.
2. Clear or overwrite example rows tab by tab, keeping the header rows and the formulas.
3. Wire the agreed feed (form trigger, webhook, or Zapier) and run it once against a test submission.
4. Keep `DRY_RUN=true` on the Slack summary until a test post in a private channel looks right.
5. Only then connect Looker Studio or, if the data is aggregate-only, a published CSV for the web app.
