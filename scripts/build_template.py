#!/usr/bin/env python3
"""Build the summit dashboard workbook and CSVs from one source of truth.

Run from the kit root:

    python3 scripts/build_template.py

The event date 2027-03-15 is an EXAMPLE PLACEHOLDER so formulas have a
real date to work with. It is not the confirmed summit date.
"""

from __future__ import annotations

import csv
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.page import PageMargins

# Allow `python3 scripts/build_template.py` from the kit root or this folder.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sample_data import (  # noqa: E402
    AGENDA,
    BANNER,
    BUDGET,
    CURRENCY,
    EVENT_DATE,
    EVENT_MONTH,
    EVENT_NAME,
    HEADLINE_DEFAULTS,
    PLANNED_SLOTS,
    POST_EVENT,
    REG_TARGET,
    REGISTRATIONS,
    RISKS,
    SPEAKER_TARGET,
    SPEAKERS,
    SPONSOR_TARGET,
    SPONSORS,
    TASKS,
    TIMEZONE,
    TIMELINE,
)

ROOT = Path(__file__).resolve().parents[1]
TEMPLATE_DIR = ROOT / "template"
CSV_DIR = TEMPLATE_DIR / "csv"
WEB_DATA = ROOT / "web-app" / "data"

# Snapshot used only for pre-computed CSV columns. The workbook uses TODAY().
SNAPSHOT = date(2026, 11, 23)

NAVY = "1B3A4B"
TEAL = "2A6F7F"
GOLD = "C4A35A"
INK = "1A1A1A"
MUTED = "5C6B73"
PAPER = "FBF7F0"
BANNER_BG = "F3E2A8"
BANNER_FG = "6B4E00"
HEADER_BG = "1B3A4B"
HEADER_FG = "FFFFFF"
INPUT_BG = "E8F3F6"
FORMULA_BG = "F0EEEA"
GREEN_BG = "DCEFE4"
RED_BG = "F8D7DA"
AMBER_BG = "FCEFC7"
SECTION_BG = "E4EEF0"
THIN = Border(
    left=Side(style="thin", color="D5D0C7"),
    right=Side(style="thin", color="D5D0C7"),
    top=Side(style="thin", color="D5D0C7"),
    bottom=Side(style="thin", color="D5D0C7"),
)


def font(name="Calibri", size=11, bold=False, color=INK, italic=False):
    return Font(name=name, size=size, bold=bold, color=color, italic=italic)


def fill(hex_color):
    return PatternFill("solid", fgColor=hex_color)


def apply_banner(ws, row, cols, text=BANNER):
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=cols)
    cell = ws.cell(row, 1, text)
    cell.font = font(size=10, bold=True, color=BANNER_FG)
    cell.fill = fill(BANNER_BG)
    cell.alignment = Alignment(wrap_text=True, vertical="center")
    for c in range(1, cols + 1):
        ws.cell(row, c).fill = fill(BANNER_BG)
        ws.cell(row, c).border = Border(bottom=Side(style="thin", color=GOLD))
    ws.row_dimensions[row].height = 30


def style_header_row(ws, row, cols):
    for c in range(1, cols + 1):
        cell = ws.cell(row, c)
        cell.font = font(size=10, bold=True, color=HEADER_FG)
        cell.fill = fill(HEADER_BG)
        cell.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
        cell.border = THIN
    ws.row_dimensions[row].height = 24


def style_section(ws, row, start_col, end_col, text):
    ws.merge_cells(start_row=row, start_column=start_col, end_row=row, end_column=end_col)
    cell = ws.cell(row, start_col, text)
    cell.font = font(size=12, bold=True, color=NAVY)
    cell.fill = fill(SECTION_BG)
    cell.alignment = Alignment(vertical="center")
    for c in range(start_col, end_col + 1):
        ws.cell(row, c).fill = fill(SECTION_BG)
        ws.cell(row, c).border = THIN
    ws.row_dimensions[row].height = 22


def paint_row(ws, row, start, end, bg=None, formula_cols=None):
    formula_cols = formula_cols or set()
    for c in range(start, end + 1):
        cell = ws.cell(row, c)
        cell.border = THIN
        cell.alignment = Alignment(vertical="center", wrap_text=True)
        if c in formula_cols:
            cell.fill = fill(FORMULA_BG)
        elif bg:
            cell.fill = fill(bg)


def add_dv(ws, formula, cells):
    dv = DataValidation(
        type="list",
        formula1=formula,
        allow_blank=True,
        showDropDown=False,
        showErrorMessage=True,
        errorTitle="Pick from the list",
        error="Please choose one of the listed values.",
    )
    ws.add_data_validation(dv)
    dv.add(cells)


def widths(ws, mapping):
    for col, w in mapping.items():
        ws.column_dimensions[col].width = w


def sheet_chrome(ws, tab_color):
    ws.sheet_properties.tabColor = tab_color
    ws.page_setup.orientation = "landscape"
    ws.page_setup.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_margins = PageMargins(0.5, 0.5, 0.6, 0.6)
    ws.oddHeader.left.text = EVENT_NAME
    ws.oddFooter.left.text = "EXAMPLE DATA — starter template"
    ws.oddFooter.right.text = "Page &P of &N"
    ws.sheet_view.showGridLines = False
    ws.sheet_view.zoomScale = 110


def write_intro(ws, cell_range, text, height=36):
    start = cell_range.split(":")[0]
    ws.merge_cells(cell_range)
    cell = ws[start]
    cell.value = text
    cell.font = font(size=10, italic=True, color=MUTED)
    cell.alignment = Alignment(wrap_text=True, vertical="center")
    ws.row_dimensions[cell.row].height = height

def write_config(wb):
    ws = wb.create_sheet("Config", 0)
    sheet_chrome(ws, NAVY)
    apply_banner(ws, 1, 3)
    write_intro(
        ws,
        "A2:C2",
        "Start here. Edit the Value column. The event date is a PLACEHOLDER "
        "so timelines and “days to event” can calculate — replace it once the "
        "real date is confirmed. Headline KPI IDs must match the catalog on the Summary tab.",
    )
    for c, h in enumerate(["Setting", "Value", "Notes"], 1):
        ws.cell(3, c, h)
    style_header_row(ws, 3, 3)
    ws.freeze_panes = "A4"

    rows = [
        ("Event name", EVENT_NAME, "Used in the dashboard title and the weekly Slack summary."),
        ("Event month", EVENT_MONTH, "The known month. The exact day is still to be confirmed."),
        (
            "Event date (placeholder)",
            EVENT_DATE,
            "EXAMPLE PLACEHOLDER — not the confirmed date. Used by Timeline due dates and “days to event”. Change this one cell and the plan shifts with it.",
        ),
        ("Time zone", TIMEZONE, "US Eastern, where the organiser is based. Use a tz database name."),
        ("Location", "To be confirmed", "EXAMPLE — city and venue, once known."),
        ("Currency", CURRENCY, "Used for budget and sponsor amounts."),
        ("Registration target", REG_TARGET, "EXAMPLE — change me. Total tickets you are aiming for."),
        ("Confirmed speakers target", SPEAKER_TARGET, "EXAMPLE — change me. How many confirmed speakers you want on the programme."),
        ("Sponsor revenue target", SPONSOR_TARGET, "EXAMPLE — change me. Committed amount, not just asked."),
        ("Planned agenda slots", PLANNED_SLOTS, "EXAMPLE — session slots you intend to fill. Breaks and lunch are not slots."),
        ("Headline KPI 1", HEADLINE_DEFAULTS[0], "Must match a KPI ID on the Summary tab catalog. These five are the numbers on the front of the dashboard."),
        ("Headline KPI 2", HEADLINE_DEFAULTS[1], "Change freely — pick any ID from the Summary catalog. Use fewer than five by leaving a cell blank."),
        ("Headline KPI 3", HEADLINE_DEFAULTS[2], ""),
        ("Headline KPI 4", HEADLINE_DEFAULTS[3], ""),
        ("Headline KPI 5", HEADLINE_DEFAULTS[4], ""),
        ("Data label", "EXAMPLE DATA", "Keep this wording until every tab holds real data."),
        ("Post-event data is simulated", "Yes", "Set to No and clear the Post-event tab after you have reviewed the layout, until the summit actually happens."),
    ]
    for i, (setting, value, notes) in enumerate(rows, start=4):
        ws.cell(i, 1, setting).font = font(bold=True)
        cell = ws.cell(i, 2, value)
        cell.fill = fill(INPUT_BG)
        cell.font = font(bold=True, color=NAVY)
        ws.cell(i, 3, notes).font = font(size=10, color=MUTED)
        for c in range(1, 4):
            ws.cell(i, c).border = THIN
            ws.cell(i, c).alignment = Alignment(vertical="center", wrap_text=True)
        ws.row_dimensions[i].height = 32 if notes and len(str(notes)) > 80 else 22

    ws["B6"].number_format = "YYYY-MM-DD"
    for r in (10, 11, 12, 13):
        ws.cell(r, 2).number_format = "#,##0"

    named = {
        "EventName": "Config!$B$4",
        "EventMonth": "Config!$B$5",
        "EventDate": "Config!$B$6",
        "EventTimeZone": "Config!$B$7",
        "RegistrationTarget": "Config!$B$10",
        "SpeakerTarget": "Config!$B$11",
        "SponsorTarget": "Config!$B$12",
        "PlannedSlots": "Config!$B$13",
        "HeadlineKPI1": "Config!$B$14",
        "HeadlineKPI2": "Config!$B$15",
        "HeadlineKPI3": "Config!$B$16",
        "HeadlineKPI4": "Config!$B$17",
        "HeadlineKPI5": "Config!$B$18",
    }
    for name, ref in named.items():
        wb.defined_names.add(DefinedName(name, attr_text=ref))

    add_dv(ws, '"Yes,No"', "B20")
    widths(ws, {"A": 34, "B": 42, "C": 92})
    return ws


def catalog_rows():
    """KPI catalog: (id, label, formula, unit, description, source).

    Formulas use direct Config!$B$n references so they survive a Google Sheets
    import even if named ranges are dropped.

    Timeline data A3:A200, status F, overdue H, days until due I
    Speakers status B, bio J, headshot K, slides L
    Agenda type H, status L
    Registrations date B, status D
    Sponsors stage C, amount committed F
    Budget and tasks: Budget D6:E50; Tasks J6:R60 status L, overdue P;
    Risks S6:Y40 status X
    Post-event overall row 4; sessions from row 5; registered C, attended D,
    feedback F, views H
    """
    return [
        ("days_to_event", "Days to event",
         "=INT(Config!$B$6-TODAY())", "days",
         "Whole days from today to the placeholder (or real) event date.",
         "Config event date minus TODAY()"),
        ("milestones_total", "Milestones on the plan",
         "=COUNTA(Timeline!A4:A200)", "count",
         "Every milestone row on the Timeline tab.",
         "Timeline column A"),
        ("milestones_complete", "Milestones complete",
         '=COUNTIF(Timeline!F4:F200,"Complete")', "count",
         "Milestones marked Complete.",
         "Timeline status"),
        ("milestones_overdue", "Milestones overdue",
         "=COUNTIF(Timeline!H4:H200,TRUE)", "count",
         "Not complete, and the due date is before today. A headline default.",
         "Timeline overdue flag"),
        ("milestones_due_14d", "Milestones due in the next 14 days",
         '=COUNTIFS(Timeline!F4:F200,"<>Complete",Timeline!I4:I200,">=0",Timeline!I4:I200,"<=14")', "count",
         "Still open, due today or within 14 days.",
         "Timeline days until due"),
        ("speakers_in_pipeline", "Speakers in the pipeline",
         '=COUNTIFS(Speakers!B4:B200,"<>Declined",Speakers!B4:B200,"<>Withdrawn",Speakers!A4:A200,"<>")', "count",
         "Everyone except Declined and Withdrawn.",
         "Speakers status"),
        ("speakers_proposed", "Proposals received (Proposed)",
         '=COUNTIF(Speakers!B4:B200,"Proposed")', "count",
         "Submitted, not yet in review.",
         "Speakers status"),
        ("speakers_under_review", "Under review",
         '=COUNTIF(Speakers!B4:B200,"Under review")', "count",
         "Being scored or discussed.",
         "Speakers status"),
        ("speakers_accepted", "Accepted (awaiting confirm)",
         '=COUNTIF(Speakers!B4:B200,"Accepted")', "count",
         "Accepted, not yet confirmed.",
         "Speakers status"),
        ("speakers_confirmed", "Confirmed speakers",
         '=COUNTIF(Speakers!B4:B200,"Confirmed")', "count",
         "Confirmed and on the programme.",
         "Speakers status"),
        ("speakers_confirmed_vs_target", "Confirmed speakers vs target",
         '=IF(Config!$B$11=0,"",COUNTIF(Speakers!B4:B200,"Confirmed")/Config!$B$11)', "ratio",
         "Confirmed divided by the target on Config. A headline default.",
         "Speakers / Config"),
        ("bios_outstanding", "Bios still outstanding",
         '=COUNTIFS(Speakers!B4:B200,"Confirmed",Speakers!J4:J200,"No")+COUNTIFS(Speakers!B4:B200,"Accepted",Speakers!J4:J200,"No")', "count",
         "Accepted or confirmed speakers with Bio received = No.",
         "Speakers bio flag"),
        ("headshots_outstanding", "Headshots still outstanding",
         '=COUNTIFS(Speakers!B4:B200,"Confirmed",Speakers!K4:K200,"No")+COUNTIFS(Speakers!B4:B200,"Accepted",Speakers!K4:K200,"No")', "count",
         "Accepted or confirmed speakers with Headshot received = No.",
         "Speakers headshot flag"),
        ("slides_outstanding", "Slides still outstanding",
         '=COUNTIFS(Speakers!B4:B200,"Confirmed",Speakers!L4:L200,"No")+COUNTIFS(Speakers!B4:B200,"Accepted",Speakers!L4:L200,"No")', "count",
         "Accepted or confirmed speakers with Slides received = No.",
         "Speakers slides flag"),
        ("agenda_slots_planned", "Planned agenda slots",
         "=Config!$B$13", "count",
         "The target number of session slots, from Config.",
         "Config"),
        ("agenda_slots_filled", "Agenda slots filled",
         '=COUNTIFS(Agenda!L4:L200,"Filled",Agenda!H4:H200,"<>Housekeeping",Agenda!H4:H200,"<>Break")', "count",
         "Filled sessions, excluding breaks and housekeeping.",
         "Agenda status and type"),
        ("agenda_slots_tentative", "Agenda slots tentative",
         '=COUNTIF(Agenda!L4:L200,"Tentative")', "count",
         "Held for a speaker who is not yet confirmed.",
         "Agenda status"),
        ("agenda_slots_unfilled", "Agenda slots unfilled",
         '=COUNTIF(Agenda!L4:L200,"Unfilled")', "count",
         "Empty session slots. A headline default. Breaks are not counted.",
         "Agenda status"),
        ("registrations_total", "Registrations received",
         '=COUNTIF(Registrations!D4:D5000,"Registered")', "count",
         "Current registrations, excluding cancelled and waitlist.",
         "Registrations status"),
        ("registrations_target", "Registration target",
         "=Config!$B$10", "count",
         "The target from Config.",
         "Config"),
        ("registrations_vs_target", "Registrations vs target",
         '=IF(Config!$B$10=0,"",COUNTIF(Registrations!D4:D5000,"Registered")/Config!$B$10)', "ratio",
         "Registered divided by target. A headline default.",
         "Registrations / Config"),
        ("registrations_last_7d", "Registrations in the last 7 days",
         '=COUNTIFS(Registrations!D4:D5000,"Registered",Registrations!B4:B5000,">="&TODAY()-7)', "count",
         "The recent pace. Uses TODAY(), so it will look quiet if the example dates end before you open the file.",
         "Registrations date and status"),
        ("registrations_cancelled", "Cancelled registrations",
         '=COUNTIF(Registrations!D4:D5000,"Cancelled")', "count",
         "Cancelled rows, not included in the total.",
         "Registrations status"),
        ("sponsors_committed_count", "Sponsors committed",
         '=COUNTIF(Sponsors!C4:C200,"Committed")', "count",
         "Organisations at the Committed stage.",
         "Sponsors stage"),
        ("sponsors_committed_amount", "Sponsor amount committed",
         '=SUMIF(Sponsors!C4:C200,"Committed",Sponsors!F4:F200)', "currency",
         "Sum of Amount committed for Committed rows.",
         "Sponsors"),
        ("sponsors_target", "Sponsor revenue target",
         "=Config!$B$12", "currency",
         "The target from Config.",
         "Config"),
        ("sponsors_vs_target", "Sponsor amount vs target",
         '=IF(Config!$B$12=0,"",SUMIF(Sponsors!C4:C200,"Committed",Sponsors!F4:F200)/Config!$B$12)', "ratio",
         "Committed amount divided by target. A headline default.",
         "Sponsors / Config"),
        ("budget_budgeted", "Total budgeted",
         "=SUM('Budget and tasks'!D6:D50)", "currency",
         "Sum of the Budget table on the Budget and tasks tab.",
         "Budget and tasks"),
        ("budget_spent", "Total spent",
         "=SUM('Budget and tasks'!E6:E50)", "currency",
         "Sum of amount spent on the Budget table.",
         "Budget and tasks"),
        ("budget_remaining", "Budget remaining",
         "=SUM('Budget and tasks'!D6:D50)-SUM('Budget and tasks'!E6:E50)", "currency",
         "Budgeted minus spent.",
         "Budget and tasks"),
        ("budget_spent_vs_budget", "Spent vs budget",
         '=IF(SUM(\'Budget and tasks\'!D6:D50)=0,"",SUM(\'Budget and tasks\'!E6:E50)/SUM(\'Budget and tasks\'!D6:D50))', "ratio",
         "Spent divided by budgeted.",
         "Budget and tasks"),
        ("tasks_open", "Open tasks",
         '=COUNTIFS(\'Budget and tasks\'!J6:J60,"<>",\'Budget and tasks\'!L6:L60,"<>Done")', "count",
         "Tasks whose status is not Done.",
         "Budget and tasks — Tasks table"),
        ("tasks_overdue", "Overdue tasks",
         "=COUNTIF('Budget and tasks'!P6:P60,TRUE)", "count",
         "Open tasks with a due date before today.",
         "Budget and tasks — overdue flag"),
        ("risks_open", "Open or mitigating risks",
         '=COUNTIF(\'Budget and tasks\'!X6:X40,"Open")+COUNTIF(\'Budget and tasks\'!X6:X40,"Mitigating")', "count",
         "Risks not yet Closed.",
         "Budget and tasks — Risks table"),
        ("attendance_total", "Attendance (post-event)",
         "='Post-event'!D4", "count",
         "Attended count from the Event overall row on Post-event. Example data until the summit happens.",
         "Post-event overall row"),
        ("no_show_rate", "No-show rate (post-event)",
         '=IF(\'Post-event\'!C4=0,"",(\'Post-event\'!C4-\'Post-event\'!D4)/\'Post-event\'!C4)', "ratio",
         "Overall registered minus attended, divided by registered. Example data until the summit happens.",
         "Post-event overall row"),
        ("feedback_score", "Feedback score (post-event)",
         "='Post-event'!F4", "score",
         "Average feedback on the overall row, typically on a 1–5 scale.",
         "Post-event overall row"),
        ("recording_views", "Recording views (post-event)",
         "=SUM('Post-event'!H5:H200)", "count",
         "Sum of session recording views, excluding the overall row so it is not double-counted.",
         "Post-event"),
    ]


def write_summary(wb):
    ws = wb.create_sheet("Summary", 1)
    sheet_chrome(ws, TEAL)
    apply_banner(ws, 1, 6)
    write_intro(
        ws,
        "A2:F2",
        "How to change the headline numbers: edit Config cells B14:B18 and pick any KPI ID from the catalog "
        "starting at row 14 below. Leave a headline blank if you only want three or four numbers. "
        "All values are formulas — do not type over them.",
    )

    ws["A3"] = "Event"
    ws["B3"] = "=Config!$B$4"
    ws["C3"] = "Placeholder date"
    ws["D3"] = "=Config!$B$6"
    ws["D3"].number_format = "YYYY-MM-DD"
    ws["E3"] = "Days to event"
    ws["F3"] = "=INT(Config!$B$6-TODAY())"
    ws["F3"].number_format = "#,##0"
    for c in range(1, 7):
        ws.cell(3, c).fill = fill(SECTION_BG)
        ws.cell(3, c).font = font(bold=True, color=NAVY)
        ws.cell(3, c).border = THIN
        ws.cell(3, c).alignment = Alignment(vertical="center")

    style_section(ws, 4, 1, 6, "Headline numbers  —  the 3 to 5 you check most. Driven by Config.")
    for c, h in enumerate(["#", "KPI ID", "Label", "Value", "Unit", "What this is"], 1):
        ws.cell(5, c, h)
    style_header_row(ws, 5, 6)
    ws.freeze_panes = "A14"

    for i in range(1, 6):
        r = 5 + i
        ws.cell(r, 1, i).alignment = Alignment(horizontal="center")
        ws.cell(r, 2, f'=IF(INDEX(Config!$B$14:$B$18,{i})="","",INDEX(Config!$B$14:$B$18,{i}))')
        ws.cell(r, 3, f'=IF(B{r}="","",IFERROR(INDEX($B$14:$B$60,MATCH(B{r},$A$14:$A$60,0)),"Unknown KPI ID — check the catalog"))')
        ws.cell(r, 4, f'=IF(B{r}="","",IFERROR(INDEX($C$14:$C$60,MATCH(B{r},$A$14:$A$60,0)),""))')
        ws.cell(r, 5, f'=IF(B{r}="","",IFERROR(INDEX($D$14:$D$60,MATCH(B{r},$A$14:$A$60,0)),""))')
        ws.cell(r, 6, f'=IF(B{r}="","",IFERROR(INDEX($E$14:$E$60,MATCH(B{r},$A$14:$A$60,0)),""))')
        paint_row(ws, r, 1, 6, bg=PAPER, formula_cols={2, 3, 4, 5, 6})
        ws.row_dimensions[r].height = 22

    write_intro(
        ws,
        "A12:F12",
        "KPI catalog  —  every headline number is looked up from here. "
        "Add a new metric as a new row (see GUIDE_REBUILD_WITH_CLAUDE_CODE.md). "
        "Gray cells are formulas; leave them alone.",
        height=28,
    )
    for c, h in enumerate(["KPI ID", "Label", "Value", "Unit", "What this is", "Where it comes from"], 1):
        ws.cell(13, c, h)
    style_header_row(ws, 13, 6)

    catalog = catalog_rows()
    percent_ids = {
        "speakers_confirmed_vs_target",
        "registrations_vs_target",
        "sponsors_vs_target",
        "budget_spent_vs_budget",
        "no_show_rate",
    }
    currency_ids = {
        "sponsors_committed_amount",
        "sponsors_target",
        "budget_budgeted",
        "budget_spent",
        "budget_remaining",
    }
    for i, (kid, label, formula, unit, desc, source) in enumerate(catalog):
        r = 14 + i
        ws.cell(r, 1, kid).font = font(name="Consolas", size=10, color=NAVY)
        ws.cell(r, 2, label)
        ws.cell(r, 3, formula)
        ws.cell(r, 4, unit)
        ws.cell(r, 5, desc)
        ws.cell(r, 6, source)
        paint_row(ws, r, 1, 6, formula_cols={3})
        if kid in percent_ids:
            ws.cell(r, 3).number_format = "0.0%"
        elif kid in currency_ids:
            ws.cell(r, 3).number_format = '"$"#,##0'
        elif unit == "score":
            ws.cell(r, 3).number_format = "0.0"
        else:
            ws.cell(r, 3).number_format = "#,##0"
        ws.row_dimensions[r].height = 20

    last = 13 + len(catalog)
    for r in range(6, 11):
        ws.cell(r, 4).number_format = "General"

    widths(ws, {"A": 34, "B": 36, "C": 42, "D": 16, "E": 64, "F": 36})

    config = wb["Config"]
    add_dv(config, f"Summary!$A$14:$A${last}", "B14:B18")
    return ws

def write_timeline(wb):
    ws = wb.create_sheet("Timeline")
    sheet_chrome(ws, "C4A35A")
    apply_banner(ws, 1, 10)
    write_intro(
        ws,
        "A2:J2",
        "Due dates are computed from the placeholder event date on Config, using the “Days before event” column. "
        "A negative number means the milestone is due after the event. Change the offset, not the due date, so the plan stays attached to Config.",
    )
    headers = [
        "Milestone ID", "Milestone", "Category", "Owner",
        "Days before event", "Status", "Due date", "Overdue",
        "Days until due", "Notes",
    ]
    for c, h in enumerate(headers, 1):
        ws.cell(3, c, h)
    style_header_row(ws, 3, 10)
    ws.freeze_panes = "A4"
    ws.auto_filter.ref = "A3:J200"

    for i, (mid, name, category, owner, days_before, status, notes) in enumerate(TIMELINE):
        r = 4 + i
        ws.cell(r, 1, mid)
        ws.cell(r, 2, name)
        ws.cell(r, 3, category)
        ws.cell(r, 4, owner)
        ws.cell(r, 5, days_before)
        ws.cell(r, 6, status)
        ws.cell(r, 7, f'=IF(A{r}="","",Config!$B$6-E{r})')
        ws.cell(r, 7).number_format = "YYYY-MM-DD"
        ws.cell(r, 8, f'=IF(A{r}="","",AND(F{r}<>"Complete",G{r}<TODAY()))')
        ws.cell(r, 9, f'=IF(A{r}="","",G{r}-TODAY())')
        ws.cell(r, 10, notes)
        paint_row(ws, r, 1, 10, formula_cols={7, 8, 9})
        ws.cell(r, 5).fill = fill(INPUT_BG)
        ws.cell(r, 6).fill = fill(INPUT_BG)

    add_dv(ws, '"Not started,In progress,Complete,Blocked"', "F4:F200")
    add_dv(ws, '"Venue,Speakers,Sponsors,Registrations,Agenda,Promotion,Post-event"', "C4:C200")
    ws.conditional_formatting.add(
        "H4:H200",
        CellIsRule(operator="equal", formula=["TRUE"], fill=fill(RED_BG), font=font(bold=True, color="7A1F1F")),
    )
    ws.conditional_formatting.add(
        "F4:F200",
        CellIsRule(operator="equal", formula=['"Complete"'], fill=fill(GREEN_BG)),
    )
    widths(ws, {"A": 14, "B": 38, "C": 16, "D": 16, "E": 20, "F": 14, "G": 14, "H": 12, "I": 16, "J": 56})
    return ws


def write_speakers(wb):
    ws = wb.create_sheet("Speakers")
    sheet_chrome(ws, "2A6F7F")
    apply_banner(ws, 1, 15)
    write_intro(
        ws,
        "A2:O2",
        "Status pipeline: Proposed → Under review → Accepted → Confirmed. "
        "Declined and Withdrawn are terminal and are excluded from “in the pipeline”. "
        "Every name and email here is fictional and uses example.com.",
    )
    headers = [
        "Speaker ID", "Status", "Full name", "Email", "Organization",
        "Country", "Time zone", "Proposed session title", "Track",
        "Bio received", "Headshot received", "Slides received",
        "Date submitted", "Notes", "Data label",
    ]
    for c, h in enumerate(headers, 1):
        ws.cell(3, c, h)
    style_header_row(ws, 3, 15)
    ws.freeze_panes = "A4"
    ws.auto_filter.ref = "A3:O200"

    for i, row in enumerate(SPEAKERS):
        r = 4 + i
        (sid, status, name, email, org, country, tz, title, track,
         bio, headshot, slides, submitted, notes) = row
        values = [sid, status, name, email, org, country, tz, title, track,
                  bio, headshot, slides, date.fromisoformat(submitted), notes, "EXAMPLE DATA"]
        for c, v in enumerate(values, 1):
            ws.cell(r, c, v)
        paint_row(ws, r, 1, 15)
        ws.cell(r, 2).fill = fill(INPUT_BG)
        for c in (10, 11, 12):
            ws.cell(r, c).fill = fill(INPUT_BG)
        ws.cell(r, 13).number_format = "YYYY-MM-DD"
        ws.row_dimensions[r].height = 28

    add_dv(ws, '"Proposed,Under review,Accepted,Confirmed,Waitlist,Declined,Withdrawn"', "B4:B200")
    add_dv(ws, '"Assurance,Engineering,Leadership,Workshop,Plenary"', "I4:I200")
    add_dv(ws, '"Yes,No"', "J4:L200")
    ws.conditional_formatting.add("B4:B200", CellIsRule(operator="equal", formula=['"Confirmed"'], fill=fill(GREEN_BG)))
    ws.conditional_formatting.add("B4:B200", CellIsRule(operator="equal", formula=['"Accepted"'], fill=fill(AMBER_BG)))
    ws.conditional_formatting.add("B4:B200", CellIsRule(operator="equal", formula=['"Declined"'], fill=fill("EEEEEE")))
    ws.conditional_formatting.add("B4:B200", CellIsRule(operator="equal", formula=['"Withdrawn"'], fill=fill("EEEEEE")))
    for col in ("J", "K", "L"):
        ws.conditional_formatting.add(
            f"{col}4:{col}200",
            CellIsRule(operator="equal", formula=['"No"'], fill=fill(AMBER_BG)),
        )
    widths(ws, {
        "A": 12, "B": 14, "C": 18, "D": 30, "E": 24, "F": 16, "G": 20,
        "H": 52, "I": 14, "J": 14, "K": 18, "L": 16, "M": 16, "N": 48, "O": 16,
    })
    return ws


def write_agenda(wb):
    ws = wb.create_sheet("Agenda")
    sheet_chrome(ws, "3D5A46")
    apply_banner(ws, 1, 15)
    write_intro(
        ws,
        "A2:O2",
        "EXAMPLE 2-day agenda structure — change it to match the real programme. "
        "Dates are the placeholder event date (Day 1) and the next day (Day 2). "
        "Breaks and housekeeping are listed for the run of show but are not counted as planned session slots. "
        "Status Unfilled is the empty-slot KPI.",
    )
    headers = [
        "Slot ID", "Day label", "Date", "Start", "End", "Track", "Room",
        "Session type", "Session title", "Speaker name", "Speaker ID",
        "Status", "Notes", "Data label", "Unfilled?",
    ]
    for c, h in enumerate(headers, 1):
        ws.cell(3, c, h)
    style_header_row(ws, 3, 15)
    ws.freeze_panes = "A4"
    ws.auto_filter.ref = "A3:O200"

    for i, row in enumerate(AGENDA):
        r = 4 + i
        (sid, day_offset, start, end, track, room, typ, title, speaker, sp_id, status, notes) = row
        ws.cell(r, 1, sid)
        ws.cell(r, 2, f"Day {day_offset + 1} (example)")
        ws.cell(r, 3, f"=Config!$B$6+{day_offset}")
        ws.cell(r, 3).number_format = "YYYY-MM-DD"
        sh, sm = map(int, start.split(":"))
        eh, em = map(int, end.split(":"))
        ws.cell(r, 4, datetime(1899, 12, 30, sh, sm))
        ws.cell(r, 5, datetime(1899, 12, 30, eh, em))
        ws.cell(r, 4).number_format = "HH:MM"
        ws.cell(r, 5).number_format = "HH:MM"
        ws.cell(r, 6, track)
        ws.cell(r, 7, room)
        ws.cell(r, 8, typ)
        ws.cell(r, 9, title)
        ws.cell(r, 10, speaker)
        ws.cell(r, 11, sp_id)
        ws.cell(r, 12, status)
        ws.cell(r, 13, notes)
        ws.cell(r, 14, "EXAMPLE DATA")
        ws.cell(r, 15, f'=IF(A{r}="","",L{r}="Unfilled")')
        paint_row(ws, r, 1, 15, formula_cols={3, 15})
        ws.cell(r, 12).fill = fill(INPUT_BG)
        ws.row_dimensions[r].height = 26

    add_dv(ws, '"Plenary,Assurance,Engineering,Leadership,Workshop,—"', "F4:F200")
    add_dv(ws, '"Keynote,Talk,Panel,Workshop,Break,Housekeeping"', "H4:H200")
    add_dv(ws, '"Filled,Tentative,Unfilled,Break"', "L4:L200")
    ws.conditional_formatting.add("L4:L200", CellIsRule(operator="equal", formula=['"Unfilled"'], fill=fill(RED_BG)))
    ws.conditional_formatting.add("L4:L200", CellIsRule(operator="equal", formula=['"Tentative"'], fill=fill(AMBER_BG)))
    ws.conditional_formatting.add("L4:L200", CellIsRule(operator="equal", formula=['"Filled"'], fill=fill(GREEN_BG)))
    widths(ws, {
        "A": 10, "B": 18, "C": 14, "D": 8, "E": 8, "F": 14, "G": 12,
        "H": 14, "I": 56, "J": 44, "K": 22, "L": 12, "M": 48, "N": 16, "O": 12,
    })
    return ws

def write_registrations(wb):
    ws = wb.create_sheet("Registrations")
    sheet_chrome(ws, "4A3F6B")
    apply_banner(ws, 1, 11)
    write_intro(
        ws,
        "A2:K2",
        "EXAMPLE DATA only — every attendee is fictional and every email uses example.com. "
        "Never publish this tab to the web if it holds real personal data. "
        "The example series runs from registration opening (180 days before the placeholder date) through 22 November 2026.",
    )
    headers = [
        "Registration ID", "Registered date", "Ticket type", "Status",
        "Country", "Time zone", "Source / UTM", "Organization type",
        "Attendee name", "Email", "Data label",
    ]
    for c, h in enumerate(headers, 1):
        ws.cell(3, c, h)
    style_header_row(ws, 3, 11)
    ws.freeze_panes = "A4"
    ws.auto_filter.ref = "A3:K5000"

    for i, row in enumerate(REGISTRATIONS):
        r = 4 + i
        for c, v in enumerate(row, 1):
            ws.cell(r, c, v)
        paint_row(ws, r, 1, 11)
        ws.cell(r, 2).number_format = "YYYY-MM-DD"
        ws.cell(r, 4).fill = fill(INPUT_BG)

    add_dv(ws, '"Early bird,Regular,Speaker,Sponsor,Volunteer"', "C4:C5000")
    add_dv(ws, '"Registered,Cancelled,Waitlist"', "D4:D5000")
    ws.conditional_formatting.add("D4:D5000", CellIsRule(operator="equal", formula=['"Cancelled"'], fill=fill("EEEEEE")))
    ws.conditional_formatting.add("D4:D5000", CellIsRule(operator="equal", formula=['"Waitlist"'], fill=fill(AMBER_BG)))
    widths(ws, {
        "A": 16, "B": 16, "C": 14, "D": 12, "E": 18, "F": 22, "G": 18,
        "H": 16, "I": 18, "J": 32, "K": 16,
    })
    return ws


def write_sponsors(wb):
    ws = wb.create_sheet("Sponsors")
    sheet_chrome(ws, "6B3A2A")
    apply_banner(ws, 1, 11)
    write_intro(
        ws,
        "A2:K2",
        "Pipeline: Prospect → Conversation → Proposal → Committed (or Declined). "
        "Only the Amount committed on Committed rows feeds the revenue KPI. "
        "Every organisation name here is fictional.",
    )
    headers = [
        "Sponsor ID", "Organization", "Pipeline stage", "Tier",
        "Amount asked", "Amount committed", "Currency",
        "Deliverables promised", "Deliverables status", "Owner", "Notes",
    ]
    for c, h in enumerate(headers, 1):
        ws.cell(3, c, h)
    style_header_row(ws, 3, 11)
    ws.freeze_panes = "A4"
    ws.auto_filter.ref = "A3:K200"

    for i, row in enumerate(SPONSORS):
        r = 4 + i
        (sid, org, stage, tier, asked, committed, deliverables, deliv_status, owner, notes) = row
        values = [sid, org, stage, tier, asked, committed, CURRENCY, deliverables, deliv_status, owner, notes]
        for c, v in enumerate(values, 1):
            ws.cell(r, c, v)
        paint_row(ws, r, 1, 11)
        ws.cell(r, 5).number_format = '"$"#,##0'
        ws.cell(r, 6).number_format = '"$"#,##0'
        ws.cell(r, 3).fill = fill(INPUT_BG)
        ws.cell(r, 6).fill = fill(INPUT_BG)
        ws.row_dimensions[r].height = 28

    add_dv(ws, '"Prospect,Conversation,Proposal,Committed,Declined"', "C4:C200")
    add_dv(ws, '"Title,Gold,Silver,Community"', "D4:D200")
    add_dv(ws, '"Not started,In progress,Complete,—"', "I4:I200")
    ws.conditional_formatting.add("C4:C200", CellIsRule(operator="equal", formula=['"Committed"'], fill=fill(GREEN_BG)))
    ws.conditional_formatting.add("C4:C200", CellIsRule(operator="equal", formula=['"Declined"'], fill=fill("EEEEEE")))
    widths(ws, {
        "A": 12, "B": 24, "C": 16, "D": 12, "E": 14, "F": 18, "G": 10,
        "H": 48, "I": 18, "J": 16, "K": 48,
    })
    return ws


def write_budget_and_tasks(wb):
    """Three tables on one tab, side by side.

    Budget A-H: header row 4, totals row 5, data rows 6-50
      A ID, B Category, C Description, D Budgeted, E Spent, F Remaining, G Owner, H Notes
    Tasks J-R: header row 4, note row 5, data rows 6-60
      J ID, K Task, L Status, M Owner, N Days before event, O Due date, P Overdue, Q Area, R Notes
    Risks S-Y: header row 4, note row 5, data rows 6-40
      S ID, T Risk, U Likelihood, V Impact, W Owner, X Status, Y Mitigation
    """
    ws = wb.create_sheet("Budget and tasks")
    sheet_chrome(ws, "2F4A3C")
    apply_banner(ws, 1, 25)
    write_intro(
        ws,
        "A2:Y2",
        "Three tables live on this one tab, side by side: Budget (columns A–H), Tasks (J–R) and Top risks (S–Y). "
        "Gray cells are formulas. If you insert rows, keep budget lines in rows 6–50, tasks in 6–60 and risks in 6–40, "
        "or update the ranges on the Summary tab. Task due dates use the same “days before event” idea as Timeline.",
        height=40,
    )

    style_section(ws, 3, 1, 8, "Section 1 — Budget")
    for c, h in enumerate(["Line ID", "Category", "Description", "Budgeted", "Spent", "Remaining", "Owner", "Notes"], 1):
        ws.cell(4, c, h)
    style_header_row(ws, 4, 8)

    ws.cell(5, 2, "TOTAL")
    ws["B5"].font = font(bold=True, color=NAVY)
    ws["D5"] = "=SUM(D6:D50)"
    ws["E5"] = "=SUM(E6:E50)"
    ws["F5"] = "=D5-E5"
    for c in range(1, 9):
        ws.cell(5, c).fill = fill(SECTION_BG)
        ws.cell(5, c).border = THIN
        ws.cell(5, c).font = font(bold=True, color=NAVY)
    for c in (4, 5, 6):
        ws.cell(5, c).number_format = '"$"#,##0'
        ws.cell(5, c).fill = fill(FORMULA_BG)

    for i, row in enumerate(BUDGET):
        r = 6 + i
        lid, category, desc, budgeted, spent, owner, notes = row
        ws.cell(r, 1, lid)
        ws.cell(r, 2, category)
        ws.cell(r, 3, desc)
        ws.cell(r, 4, budgeted)
        ws.cell(r, 5, spent)
        ws.cell(r, 6, f'=IF(A{r}="","",D{r}-E{r})')
        ws.cell(r, 7, owner)
        ws.cell(r, 8, notes)
        paint_row(ws, r, 1, 8, formula_cols={6})
        ws.cell(r, 4).fill = fill(INPUT_BG)
        ws.cell(r, 5).fill = fill(INPUT_BG)
        for c in (4, 5, 6):
            ws.cell(r, c).number_format = '"$"#,##0'
        ws.row_dimensions[r].height = 22

    for r in range(6 + len(BUDGET), 51):
        ws.cell(r, 6, f'=IF(A{r}="","",D{r}-E{r})')
        paint_row(ws, r, 1, 8, formula_cols={6})
        ws.cell(r, 6).number_format = '"$"#,##0'

    style_section(ws, 3, 10, 18, "Section 2 — Tasks")
    for c, h in enumerate(
        ["Task ID", "Task", "Status", "Owner", "Days before event", "Due date", "Overdue", "Area", "Notes"],
        10,
    ):
        cell = ws.cell(4, c, h)
        cell.font = font(size=10, bold=True, color=HEADER_FG)
        cell.fill = fill(HEADER_BG)
        cell.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
        cell.border = THIN
    ws.merge_cells("J5:R5")
    ws["J5"] = "Due date is the Config event date minus “Days before event”. Overdue is TRUE when status is not Done and the due date is before today."
    ws["J5"].font = font(size=9, italic=True, color=MUTED)
    ws["J5"].alignment = Alignment(wrap_text=True, vertical="center")
    for c in range(10, 19):
        ws.cell(5, c).fill = fill(SECTION_BG)

    for i, row in enumerate(TASKS):
        r = 6 + i
        tid, task, owner, days_before, status, area, notes = row
        ws.cell(r, 10, tid)
        ws.cell(r, 11, task)
        ws.cell(r, 12, status)
        ws.cell(r, 13, owner)
        ws.cell(r, 14, days_before)
        ws.cell(r, 15, f'=IF(J{r}="","",Config!$B$6-N{r})')
        ws.cell(r, 15).number_format = "YYYY-MM-DD"
        ws.cell(r, 16, f'=IF(J{r}="","",AND(L{r}<>"Done",O{r}<TODAY()))')
        ws.cell(r, 17, area)
        ws.cell(r, 18, notes)
        paint_row(ws, r, 10, 18, formula_cols={15, 16})
        ws.cell(r, 12).fill = fill(INPUT_BG)
        ws.cell(r, 14).fill = fill(INPUT_BG)
        ws.row_dimensions[r].height = 28

    for r in range(6 + len(TASKS), 61):
        ws.cell(r, 15, f'=IF(J{r}="","",Config!$B$6-N{r})')
        ws.cell(r, 15).number_format = "YYYY-MM-DD"
        ws.cell(r, 16, f'=IF(J{r}="","",AND(L{r}<>"Done",O{r}<TODAY()))')
        paint_row(ws, r, 10, 18, formula_cols={15, 16})

    add_dv(ws, '"Open,In progress,Done,Blocked"', "L6:L60")

    style_section(ws, 3, 19, 25, "Section 3 — Top risks")
    for c, h in enumerate(
        ["Risk ID", "Risk", "Likelihood", "Impact", "Owner", "Status", "Mitigation"],
        19,
    ):
        cell = ws.cell(4, c, h)
        cell.font = font(size=10, bold=True, color=HEADER_FG)
        cell.fill = fill(HEADER_BG)
        cell.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
        cell.border = THIN
    ws.merge_cells("S5:Y5")
    ws["S5"] = "Keep this to the risks you actually watch. Status Open or Mitigating counts toward the open-risks KPI; Closed does not."
    ws["S5"].font = font(size=9, italic=True, color=MUTED)
    ws["S5"].alignment = Alignment(wrap_text=True, vertical="center")
    for c in range(19, 26):
        ws.cell(5, c).fill = fill(SECTION_BG)

    for i, row in enumerate(RISKS):
        r = 6 + i
        rid, risk, likelihood, impact, owner, status, mitigation = row
        values = [rid, risk, likelihood, impact, owner, status, mitigation]
        for c, v in enumerate(values, 19):
            ws.cell(r, c, v)
        paint_row(ws, r, 19, 25)
        ws.cell(r, 24).fill = fill(INPUT_BG)
        ws.row_dimensions[r].height = 36

    for r in range(6 + len(RISKS), 41):
        paint_row(ws, r, 19, 25)

    add_dv(ws, '"High,Medium,Low"', "U6:V40")
    add_dv(ws, '"Open,Mitigating,Closed"', "X6:X40")

    ws.conditional_formatting.add(
        "P6:P60",
        CellIsRule(operator="equal", formula=["TRUE"], fill=fill(RED_BG), font=font(bold=True, color="7A1F1F")),
    )
    ws.conditional_formatting.add("L6:L60", CellIsRule(operator="equal", formula=['"Done"'], fill=fill(GREEN_BG)))
    ws.conditional_formatting.add("L6:L60", CellIsRule(operator="equal", formula=['"Blocked"'], fill=fill(RED_BG)))
    ws.conditional_formatting.add("X6:X40", CellIsRule(operator="equal", formula=['"Open"'], fill=fill(AMBER_BG)))
    ws.conditional_formatting.add("X6:X40", CellIsRule(operator="equal", formula=['"Closed"'], fill=fill(GREEN_BG)))

    ws.column_dimensions["I"].width = 3
    widths(ws, {
        "A": 10, "B": 16, "C": 36, "D": 12, "E": 12, "F": 12, "G": 16, "H": 40,
        "J": 10, "K": 42, "L": 14, "M": 16, "N": 18, "O": 14, "P": 12, "Q": 14, "R": 36,
        "S": 10, "T": 52, "U": 12, "V": 12, "W": 16, "X": 12, "Y": 56,
    })
    ws.freeze_panes = "A6"
    return ws


def write_post_event(wb):
    ws = wb.create_sheet("Post-event")
    sheet_chrome(ws, "4A4A4A")
    apply_banner(
        ws, 1, 10,
        "EXAMPLE DATA — simulated post-event figures so you can see the layout. "
        "Clear these rows (or set Config “Post-event data is simulated” to No and ignore this tab) until the summit has happened.",
    )
    write_intro(
        ws,
        "A2:J2",
        "Row 4 is the event overall. Session rows start at row 5. "
        "Recording views on Summary sum rows 5 downward so the overall row is not double-counted. "
        "No-shows and no-show rate are formulas.",
    )
    headers = [
        "ID", "Session", "Registered", "Attended", "No-shows",
        "Feedback score", "Feedback responses", "Recording views", "Notes", "Data label",
    ]
    for c, h in enumerate(headers, 1):
        ws.cell(3, c, h)
    style_header_row(ws, 3, 10)
    ws.freeze_panes = "A5"
    ws.auto_filter.ref = "A3:J200"

    for i, row in enumerate(POST_EVENT):
        r = 4 + i
        pid, session, registered, attended, score, responses, views, notes = row
        ws.cell(r, 1, pid)
        ws.cell(r, 2, session)
        ws.cell(r, 3, registered)
        ws.cell(r, 4, attended)
        ws.cell(r, 5, f'=IF(A{r}="","",C{r}-D{r})')
        ws.cell(r, 6, score)
        ws.cell(r, 7, responses)
        ws.cell(r, 8, views)
        ws.cell(r, 9, notes)
        ws.cell(r, 10, "EXAMPLE DATA")
        paint_row(ws, r, 1, 10, formula_cols={5}, bg=SECTION_BG if i == 0 else None)
        if i == 0:
            for c in range(1, 11):
                ws.cell(r, c).font = font(bold=True, color=NAVY)
        for c in (3, 4, 5, 7, 8):
            ws.cell(r, c).number_format = "#,##0"
        ws.cell(r, 6).number_format = "0.0"
        ws.row_dimensions[r].height = 22

    widths(ws, {
        "A": 10, "B": 56, "C": 12, "D": 12, "E": 12,
        "F": 16, "G": 20, "H": 16, "I": 52, "J": 16,
    })
    return ws

def _iso(value):
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return value


def write_csv(path, headers, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(headers)
        for row in rows:
            out = []
            for v in row:
                if isinstance(v, bool):
                    out.append("TRUE" if v else "FALSE")
                elif isinstance(v, (date, datetime)):
                    out.append(_iso(v))
                else:
                    out.append(v)
            writer.writerow(out)


def export_csvs():
    CSV_DIR.mkdir(parents=True, exist_ok=True)
    WEB_DATA.mkdir(parents=True, exist_ok=True)

    config_rows = [
        ("Event name", EVENT_NAME, "Used in the dashboard title and the weekly Slack summary."),
        ("Event month", EVENT_MONTH, "The known month. The exact day is still to be confirmed."),
        ("Event date (placeholder)", EVENT_DATE.isoformat(), "EXAMPLE PLACEHOLDER — not the confirmed date."),
        ("Time zone", TIMEZONE, "US Eastern. Use a tz database name."),
        ("Location", "To be confirmed", "EXAMPLE — city and venue, once known."),
        ("Currency", CURRENCY, "Used for budget and sponsor amounts."),
        ("Registration target", REG_TARGET, "EXAMPLE — change me."),
        ("Confirmed speakers target", SPEAKER_TARGET, "EXAMPLE — change me."),
        ("Sponsor revenue target", SPONSOR_TARGET, "EXAMPLE — change me."),
        ("Planned agenda slots", PLANNED_SLOTS, "EXAMPLE — session slots you intend to fill."),
        ("Headline KPI 1", HEADLINE_DEFAULTS[0], "Must match a KPI ID in the catalog."),
        ("Headline KPI 2", HEADLINE_DEFAULTS[1], ""),
        ("Headline KPI 3", HEADLINE_DEFAULTS[2], ""),
        ("Headline KPI 4", HEADLINE_DEFAULTS[3], ""),
        ("Headline KPI 5", HEADLINE_DEFAULTS[4], ""),
        ("Data label", "EXAMPLE DATA", "Keep this wording until every tab holds real data."),
        ("Post-event data is simulated", "Yes", "Example data until the summit happens."),
    ]
    write_csv(CSV_DIR / "Config.csv", ["Setting", "Value", "Notes"], config_rows)

    timeline_rows = []
    for mid, name, category, owner, days_before, status, notes in TIMELINE:
        due = EVENT_DATE - timedelta(days=days_before)
        overdue = status != "Complete" and due < SNAPSHOT
        days_until = (due - SNAPSHOT).days
        timeline_rows.append([
            mid, name, category, owner, days_before, status,
            due.isoformat(), overdue, days_until, notes,
        ])
    write_csv(
        CSV_DIR / "Timeline.csv",
        ["Milestone ID", "Milestone", "Category", "Owner", "Days before event",
         "Status", "Due date", "Overdue", "Days until due", "Notes"],
        timeline_rows,
    )

    speaker_rows = [list(r) + ["EXAMPLE DATA"] for r in SPEAKERS]
    write_csv(
        CSV_DIR / "Speakers.csv",
        ["Speaker ID", "Status", "Full name", "Email", "Organization", "Country",
         "Time zone", "Proposed session title", "Track", "Bio received",
         "Headshot received", "Slides received", "Date submitted", "Notes", "Data label"],
        speaker_rows,
    )

    agenda_rows = []
    for sid, day_offset, start, end, track, room, typ, title, speaker, sp_id, status, notes in AGENDA:
        d = EVENT_DATE + timedelta(days=day_offset)
        agenda_rows.append([
            sid, f"Day {day_offset + 1} (example)", d.isoformat(), start, end,
            track, room, typ, title, speaker, sp_id, status, notes, "EXAMPLE DATA",
            status == "Unfilled",
        ])
    write_csv(
        CSV_DIR / "Agenda.csv",
        ["Slot ID", "Day label", "Date", "Start", "End", "Track", "Room",
         "Session type", "Session title", "Speaker name", "Speaker ID",
         "Status", "Notes", "Data label", "Unfilled?"],
        agenda_rows,
    )

    write_csv(
        CSV_DIR / "Registrations.csv",
        ["Registration ID", "Registered date", "Ticket type", "Status", "Country",
         "Time zone", "Source / UTM", "Organization type", "Attendee name", "Email", "Data label"],
        [list(r) for r in REGISTRATIONS],
    )

    sponsor_rows = []
    for sid, org, stage, tier, asked, committed, deliverables, deliv_status, owner, notes in SPONSORS:
        sponsor_rows.append([sid, org, stage, tier, asked, committed, CURRENCY, deliverables, deliv_status, owner, notes])
    write_csv(
        CSV_DIR / "Sponsors.csv",
        ["Sponsor ID", "Organization", "Pipeline stage", "Tier", "Amount asked",
         "Amount committed", "Currency", "Deliverables promised", "Deliverables status",
         "Owner", "Notes"],
        sponsor_rows,
    )

    budget_rows = []
    for lid, category, desc, budgeted, spent, owner, notes in BUDGET:
        budget_rows.append([lid, category, desc, budgeted, spent, budgeted - spent, owner, notes])
    write_csv(
        CSV_DIR / "Budget.csv",
        ["Line ID", "Category", "Description", "Budgeted", "Spent", "Remaining", "Owner", "Notes"],
        budget_rows,
    )

    task_rows = []
    for tid, task, owner, days_before, status, area, notes in TASKS:
        due = EVENT_DATE - timedelta(days=days_before)
        overdue = status != "Done" and due < SNAPSHOT
        task_rows.append([tid, task, status, owner, days_before, due.isoformat(), overdue, area, notes])
    write_csv(
        CSV_DIR / "Tasks.csv",
        ["Task ID", "Task", "Status", "Owner", "Days before event", "Due date", "Overdue", "Area", "Notes"],
        task_rows,
    )

    write_csv(
        CSV_DIR / "Risks.csv",
        ["Risk ID", "Risk", "Likelihood", "Impact", "Owner", "Status", "Mitigation"],
        [list(r) for r in RISKS],
    )

    post_rows = []
    for pid, session, registered, attended, score, responses, views, notes in POST_EVENT:
        post_rows.append([
            pid, session, registered, attended, registered - attended,
            score, responses, views, notes, "EXAMPLE DATA",
        ])
    write_csv(
        CSV_DIR / "Post-event.csv",
        ["ID", "Session", "Registered", "Attended", "No-shows", "Feedback score",
         "Feedback responses", "Recording views", "Notes", "Data label"],
        post_rows,
    )

    confirmed = sum(1 for s in SPEAKERS if s[1] == "Confirmed")
    accepted = sum(1 for s in SPEAKERS if s[1] == "Accepted")
    proposed = sum(1 for s in SPEAKERS if s[1] == "Proposed")
    under_review = sum(1 for s in SPEAKERS if s[1] == "Under review")
    in_pipeline = sum(1 for s in SPEAKERS if s[1] not in ("Declined", "Withdrawn"))
    bios_out = sum(1 for s in SPEAKERS if s[1] in ("Confirmed", "Accepted") and s[9] == "No")
    heads_out = sum(1 for s in SPEAKERS if s[1] in ("Confirmed", "Accepted") and s[10] == "No")
    slides_out = sum(1 for s in SPEAKERS if s[1] in ("Confirmed", "Accepted") and s[11] == "No")
    filled = sum(1 for a in AGENDA if a[10] == "Filled" and a[6] not in ("Housekeeping", "Break"))
    tentative = sum(1 for a in AGENDA if a[10] == "Tentative")
    unfilled = sum(1 for a in AGENDA if a[10] == "Unfilled")
    reg_total = sum(1 for r in REGISTRATIONS if r[3] == "Registered")
    reg_cancel = sum(1 for r in REGISTRATIONS if r[3] == "Cancelled")
    reg_7d = sum(1 for r in REGISTRATIONS if r[3] == "Registered" and r[1] >= SNAPSHOT - timedelta(days=7))
    committed_amt = sum(s[5] for s in SPONSORS if s[2] == "Committed")
    committed_n = sum(1 for s in SPONSORS if s[2] == "Committed")
    budgeted = sum(b[3] for b in BUDGET)
    spent = sum(b[4] for b in BUDGET)
    remaining = budgeted - spent
    overdue_ms = sum(1 for t in TIMELINE if t[5] != "Complete" and (EVENT_DATE - timedelta(days=t[4])) < SNAPSHOT)
    complete_ms = sum(1 for t in TIMELINE if t[5] == "Complete")
    due_14 = sum(
        1 for t in TIMELINE
        if t[5] != "Complete" and 0 <= (EVENT_DATE - timedelta(days=t[4]) - SNAPSHOT).days <= 14
    )
    tasks_open = sum(1 for t in TASKS if t[4] != "Done")
    tasks_overdue = sum(1 for t in TASKS if t[4] != "Done" and (EVENT_DATE - timedelta(days=t[3])) < SNAPSHOT)
    risks_open = sum(1 for t in RISKS if t[5] in ("Open", "Mitigating"))
    overall = POST_EVENT[0]
    attendance = overall[3]
    no_show_rate = (overall[2] - overall[3]) / overall[2] if overall[2] else 0
    feedback = overall[4]
    rec_views = sum(p[6] for p in POST_EVENT[1:])
    days_to_event = (EVENT_DATE - SNAPSHOT).days

    summary_snapshot = [
        ("days_to_event", "Days to event", days_to_event, "days"),
        ("milestones_total", "Milestones on the plan", len(TIMELINE), "count"),
        ("milestones_complete", "Milestones complete", complete_ms, "count"),
        ("milestones_overdue", "Milestones overdue", overdue_ms, "count"),
        ("milestones_due_14d", "Milestones due in the next 14 days", due_14, "count"),
        ("speakers_in_pipeline", "Speakers in the pipeline", in_pipeline, "count"),
        ("speakers_proposed", "Proposals received (Proposed)", proposed, "count"),
        ("speakers_under_review", "Under review", under_review, "count"),
        ("speakers_accepted", "Accepted (awaiting confirm)", accepted, "count"),
        ("speakers_confirmed", "Confirmed speakers", confirmed, "count"),
        ("speakers_confirmed_vs_target", "Confirmed speakers vs target", round(confirmed / SPEAKER_TARGET, 4), "ratio"),
        ("bios_outstanding", "Bios still outstanding", bios_out, "count"),
        ("headshots_outstanding", "Headshots still outstanding", heads_out, "count"),
        ("slides_outstanding", "Slides still outstanding", slides_out, "count"),
        ("agenda_slots_planned", "Planned agenda slots", PLANNED_SLOTS, "count"),
        ("agenda_slots_filled", "Agenda slots filled", filled, "count"),
        ("agenda_slots_tentative", "Agenda slots tentative", tentative, "count"),
        ("agenda_slots_unfilled", "Agenda slots unfilled", unfilled, "count"),
        ("registrations_total", "Registrations received", reg_total, "count"),
        ("registrations_target", "Registration target", REG_TARGET, "count"),
        ("registrations_vs_target", "Registrations vs target", round(reg_total / REG_TARGET, 4), "ratio"),
        ("registrations_last_7d", "Registrations in the last 7 days", reg_7d, "count"),
        ("registrations_cancelled", "Cancelled registrations", reg_cancel, "count"),
        ("sponsors_committed_count", "Sponsors committed", committed_n, "count"),
        ("sponsors_committed_amount", "Sponsor amount committed", committed_amt, "currency"),
        ("sponsors_target", "Sponsor revenue target", SPONSOR_TARGET, "currency"),
        ("sponsors_vs_target", "Sponsor amount vs target", round(committed_amt / SPONSOR_TARGET, 4), "ratio"),
        ("budget_budgeted", "Total budgeted", budgeted, "currency"),
        ("budget_spent", "Total spent", spent, "currency"),
        ("budget_remaining", "Budget remaining", remaining, "currency"),
        ("budget_spent_vs_budget", "Spent vs budget", round(spent / budgeted, 4) if budgeted else 0, "ratio"),
        ("tasks_open", "Open tasks", tasks_open, "count"),
        ("tasks_overdue", "Overdue tasks", tasks_overdue, "count"),
        ("risks_open", "Open or mitigating risks", risks_open, "count"),
        ("attendance_total", "Attendance (post-event)", attendance, "count"),
        ("no_show_rate", "No-show rate (post-event)", round(no_show_rate, 4), "ratio"),
        ("feedback_score", "Feedback score (post-event)", feedback, "score"),
        ("recording_views", "Recording views (post-event)", rec_views, "count"),
    ]
    write_csv(
        CSV_DIR / "Summary.csv",
        ["KPI ID", "Label", "Value", "Unit", "Snapshot date"],
        [list(r) + [SNAPSHOT.isoformat()] for r in summary_snapshot],
    )

    write_csv(
        CSV_DIR / "Budget and tasks.csv",
        ["Section", "ID", "Name or description", "Field 3", "Field 4", "Field 5", "Field 6", "Field 7", "Field 8", "Field 9"],
        [["Budget", r[0], r[2], r[1], r[3], r[4], r[5], r[6], r[7], ""] for r in budget_rows]
        + [["Task", r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]] for r in task_rows]
        + [["Risk", r[0], r[1], r[2], r[3], r[4], r[5], r[6], "", ""] for r in [list(x) for x in RISKS]],
    )

    for name in (
        "Config.csv", "Timeline.csv", "Speakers.csv", "Agenda.csv",
        "Registrations.csv", "Sponsors.csv", "Budget.csv", "Tasks.csv",
        "Risks.csv", "Post-event.csv", "Summary.csv",
    ):
        target = WEB_DATA / name
        target.write_text((CSV_DIR / name).read_text(encoding="utf-8"), encoding="utf-8")

    return {
        "days_to_event": days_to_event,
        "milestones_overdue": overdue_ms,
        "speakers_confirmed": confirmed,
        "speakers_confirmed_vs_target": confirmed / SPEAKER_TARGET,
        "agenda_slots_filled": filled,
        "agenda_slots_unfilled": unfilled,
        "agenda_slots_tentative": tentative,
        "registrations_total": reg_total,
        "registrations_vs_target": reg_total / REG_TARGET,
        "registrations_last_7d": reg_7d,
        "sponsors_committed_amount": committed_amt,
        "sponsors_vs_target": committed_amt / SPONSOR_TARGET,
        "budget_budgeted": budgeted,
        "budget_spent": spent,
        "budget_remaining": remaining,
        "tasks_open": tasks_open,
        "tasks_overdue": tasks_overdue,
        "risks_open": risks_open,
        "attendance_total": attendance,
        "no_show_rate": no_show_rate,
        "feedback_score": feedback,
        "recording_views": rec_views,
        "bios_outstanding": bios_out,
        "headshots_outstanding": heads_out,
        "slides_outstanding": slides_out,
    }


def build():
    TEMPLATE_DIR.mkdir(parents=True, exist_ok=True)
    wb = Workbook()
    default = wb.active
    default.title = "_tmp"

    write_config(wb)
    write_summary(wb)
    write_timeline(wb)
    write_speakers(wb)
    write_agenda(wb)
    write_registrations(wb)
    write_sponsors(wb)
    write_budget_and_tasks(wb)
    write_post_event(wb)
    wb.remove(default)

    out = TEMPLATE_DIR / "summit-dashboard-template.xlsx"
    wb.save(out)
    kpis = export_csvs()
    print(f"Wrote {out}")
    print(f"Wrote CSVs to {CSV_DIR} and {WEB_DATA}")
    print("Snapshot KPIs (as of " + SNAPSHOT.isoformat() + "):")
    for k, v in kpis.items():
        print(f"  {k}: {v}")
    return out, kpis


if __name__ == "__main__":
    build()
