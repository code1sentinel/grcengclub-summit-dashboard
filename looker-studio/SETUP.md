# Looker Studio setup

This is the no-code dashboard option. It reads the same Google Sheet as everything else. The click-paths below are described in general terms because Google’s product names and menus move; if a label does not match, search the Looker Studio help for “create a report from Google Sheets”.

You do not need Looker Studio to use the Sheet, the Slack summary, or the optional web app.

## Before you start

- The workbook should already be a Google Sheet you own (imported from `template/summit-dashboard-template.xlsx`).
- Share the Sheet with the Google account you will use in Looker Studio.
- Decide who will view the report. Looker Studio sharing is separate from the Sheet’s sharing.
- Do not connect a published-to-web link if the Sheet has real attendee personal data. Prefer the private “Google Sheets” connector, which respects the Sheet’s permissions.

## Connect the Sheet

1. Open Looker Studio and create a new report (or a new data source first, if you prefer).
2. Add a data source and choose the **Google Sheets** connector.
3. Pick your summit spreadsheet.
4. Add **each tab you want to chart** as its own data source (Config, Summary, Timeline, Speakers, Agenda, Registrations, Sponsors, Budget and tasks, Post-event). Looker Studio usually treats one tab as one data source. You can add more later.
5. For tabs with a banner in row 1 and headers in row 3 (most of them), check how the connector is reading the header row. If the first row of the preview is the EXAMPLE DATA banner, look for a control that sets the header row, or add a clean helper tab that starts with headers (see “Helper tabs” below).
6. Confirm types: dates as dates, amounts as numbers, status as text. Fix anything that imported as text when it should be a date or a number.
7. Give each data source a clear name, such as `Summit — Speakers`.

The Summary tab is a convenient place for scorecards because the KPIs are already calculated. The underlying tabs are better for breakdowns (by ticket type, country, track, and so on).

## Suggested scorecards (from Summary or Config)

Use the headline KPIs you actually care about. The defaults, if you have not changed Config, are:

- Registrations vs target
- Confirmed speakers vs target
- Sponsor amount vs target
- Milestones overdue
- Agenda slots unfilled

Other useful cards: days to event, registrations in the last 7 days, bios / headshots / slides outstanding, budget remaining, open tasks, open risks.

Filters: if you add a scorecard from Summary, you usually do not need a filter — each catalog row is already one metric. If you add a scorecard from a raw tab, set the aggregation (count of rows, sum of amount committed, and so on) and a filter (for example Status = Registered, or Pipeline stage = Committed).

## Suggested charts per tab

**Timeline.** A table of open milestones sorted by due date. A bar or pie of status (Complete / In progress / Not started / Blocked). A scorecard of overdue items (`Overdue` is TRUE).

**Speakers.** A stacked bar or donut of Status (the pipeline). A table of accepted or confirmed speakers with Bio / Headshot / Slides as check columns. Scorecards for each outstanding-materials count.

**Agenda.** A table grouped by Day label, Start, Track, Status. Scorecards for Filled, Tentative and Unfilled, excluding Break and Housekeeping (filter Session type). A colour on Unfilled is helpful.

**Registrations.** A time series of registrations by Registered date (filter Status = Registered). Breakdowns by Ticket type, Country, Time zone, and Source / UTM. A scorecard of total vs the registration target from Config (you may need a blend, or simply type the target into a scorecard comparison, or read it from the Summary tab).

**Sponsors.** A table of organisations and pipeline stage. A bar of Amount committed for Committed rows only, compared with the target. A simple funnel or stacked bar of pipeline stage.

**Budget and tasks.** This tab has three tables side by side, which is awkward as a single data source. Prefer one of:

- three helper tabs (Budget, Tasks, Risks) that each start at row 1 with headers, or
- the CSVs in `template/csv/Budget.csv`, `Tasks.csv` and `Risks.csv` as a temporary source while you are still on example data.

Then: a stacked bar of Budgeted vs Spent by Category; a table of open tasks by Owner; a table of Open / Mitigating risks.

**Post-event.** Hide or ignore this page until after the summit, or label it clearly as example data. Then: attendance vs registered, no-show rate, average feedback, recording views by session.

## Helper tabs

If the banner row or the side-by-side Budget and tasks layout confuses the connector, add helper tabs in the same Sheet. A helper tab can be as simple as:

```
=QUERY(Speakers!A3:O, "select * where A is not null", 1)
```

or, in Excel-style formulas after import, a straight reference to the header and data block. Keep helper tabs mechanical and documented so they can be rebuilt if someone adds a column.

## Sharing and privacy

- Share the Looker Studio report with the organising team first, as restricted viewers.
- If sponsors or the public will see a report, make a separate report that only uses aggregate data and the published agenda. Do not include the Registrations attendee columns.
- A Looker Studio report shared as “anyone with the link” can still leak personal data if the data source includes those columns, even when they are not on the page. Use a helper tab or a filtered data source that omits personal columns.

## If something looks wrong

- Every number is zero: the header row is probably off, or a filter is excluding all example rows.
- Dates are out of order: the type is still text. Set the field type to Date.
- Budget figures are huge or duplicated: the connector is reading the Tasks or Risks table on the same tab. Use a helper tab or the split CSVs.
- Headline ratios look like 0.67 instead of 67%: set the field’s comparison or percent format in Looker Studio, or use the already-formatted display from Summary cautiously (display values can be text).
