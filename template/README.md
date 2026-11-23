# Template files

- `summit-dashboard-template.xlsx` is the file to import into Google Sheets. It contains formulas, data validation, and the example rows.
- `csv/` is a values snapshot of the same tabs, for review and for the optional web app. Dates and overdue flags in the CSVs are computed as of 23 November 2026. The workbook itself uses `TODAY()`.

Rebuild both from the repo root:

```bash
python3 scripts/build_template.py
```

`Budget.csv`, `Tasks.csv` and `Risks.csv` are the three tables that live together on the “Budget and tasks” tab. `Budget and tasks.csv` is a combined export of that one tab.

Do not put real attendee exports in this folder.
