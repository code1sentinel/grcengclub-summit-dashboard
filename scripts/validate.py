#!/usr/bin/env python3
"""Check that the workbook has formulas and that snapshot KPIs are sane."""

from __future__ import annotations

import sys
from pathlib import Path

from openpyxl import load_workbook

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_template import SNAPSHOT, export_csvs
from sample_data import EVENT_DATE, EVENT_NAME

ROOT = Path(__file__).resolve().parents[1]
XLSX = ROOT / "template" / "summit-dashboard-template.xlsx"

REQUIRED_SHEETS = [
    "Config", "Summary", "Timeline", "Speakers", "Agenda",
    "Registrations", "Sponsors", "Budget and tasks", "Post-event",
]


def formulas_in(wb):
    found = []
    for name in wb.sheetnames:
        ws = wb[name]
        for row in ws.iter_rows():
            for cell in row:
                v = cell.value
                if isinstance(v, str) and v.startswith("="):
                    found.append((name, cell.coordinate, v))
    return found


def main():
    errors = []
    if not XLSX.exists():
        raise SystemExit(f"Missing {XLSX}; run scripts/build_template.py first")

    wb = load_workbook(XLSX, data_only=False)
    missing = [s for s in REQUIRED_SHEETS if s not in wb.sheetnames]
    if missing:
        errors.append(f"Missing sheets: {missing}")

    forms = formulas_in(wb)
    print(f"Sheets: {wb.sheetnames}")
    print(f"Formula cells: {len(forms)}")
    # Must have KPI catalog formulas and headline lookups and due dates.
    summary_formulas = [f for f in forms if f[0] == "Summary"]
    timeline_formulas = [f for f in forms if f[0] == "Timeline"]
    print(f"  Summary: {len(summary_formulas)}, Timeline: {len(timeline_formulas)}")
    if len(forms) < 80:
        errors.append(f"Expected many formulas, found {len(forms)}")
    if len(summary_formulas) < 30:
        errors.append(f"Summary has too few formulas: {len(summary_formulas)}")
    # Headline lookups
    if not any("MATCH" in f[2] for f in summary_formulas):
        errors.append("Summary is missing INDEX/MATCH headline lookups")
    if not any("TODAY()" in f[2] for f in forms):
        errors.append("No TODAY() formulas found")
    cfg = wb["Config"]["B4"].value
    if cfg != EVENT_NAME:
        errors.append(f"Config event name is {cfg!r}")
    from datetime import datetime as _dt
    event_cell = wb["Config"]["B6"].value
    event_as_date = event_cell.date() if isinstance(event_cell, _dt) else event_cell
    if event_as_date != EVENT_DATE:
        errors.append(f"Config event date is {event_cell!r}")

    kpis = export_csvs()
    print(f"Snapshot {SNAPSHOT.isoformat()} KPIs:")
    for k, v in kpis.items():
        print(f"  {k}: {v}")

    checks = {
        "days_to_event": lambda v: v == 112,
        "speakers_confirmed": lambda v: v == 8,
        "registrations_total": lambda v: v == 92,
        "agenda_slots_filled": lambda v: v == 10,
        "agenda_slots_unfilled": lambda v: v == 3,
        "sponsors_committed_amount": lambda v: v == 33500,
        "budget_budgeted": lambda v: v == 43800,
        "budget_spent": lambda v: v == 4030,
        "tasks_open": lambda v: v == 7,
        "tasks_overdue": lambda v: v == 1,
        "milestones_overdue": lambda v: v == 1,
        "risks_open": lambda v: v == 4,
        "feedback_score": lambda v: v == 4.4,
        "recording_views": lambda v: v == 1520,
    }
    for key, pred in checks.items():
        if not pred(kpis[key]):
            errors.append(f"Unexpected {key}={kpis[key]}")

    if not (0 < kpis["registrations_vs_target"] < 1):
        errors.append("registrations_vs_target not a sane ratio")
    if not (0 < kpis["sponsors_vs_target"] < 1):
        errors.append("sponsors_vs_target not a sane ratio")
    if not (0 < kpis["no_show_rate"] < 0.5):
        errors.append("no_show_rate not a sane ratio")

    if errors:
        print("FAIL:")
        for e in errors:
            print(" -", e)
        return 1
    print("OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
