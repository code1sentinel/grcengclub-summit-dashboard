"""Example data for the GRC Engineering Club Summit 2027 starter workbook.

All people, organisations and figures are fictional and labelled EXAMPLE DATA.
The event date is a PLACEHOLDER so formulas have a date to work with — it is
not the confirmed summit date.
"""

from __future__ import annotations

import random
from datetime import date, timedelta

EVENT_DATE = date(2027, 3, 15)
EVENT_NAME = "GRC Engineering Club Summit 2027"
EVENT_MONTH = "March 2027"
TIMEZONE = "America/New_York"
CURRENCY = "USD"
REG_TARGET = 300
SPEAKER_TARGET = 12
SPONSOR_TARGET = 50000
PLANNED_SLOTS = 16

HEADLINE_DEFAULTS = [
    "registrations_vs_target",
    "speakers_confirmed_vs_target",
    "sponsors_vs_target",
    "milestones_overdue",
    "agenda_slots_unfilled",
]

BANNER = (
    "EXAMPLE DATA — fictional people, organisations and numbers. "
    "Replace before using for real planning. "
    "The event date below is a PLACEHOLDER (not the confirmed date)."
)

# ---------------------------------------------------------------------------
# Sample data
# ---------------------------------------------------------------------------
TIMELINE = [
    # id, milestone, category, owner, days_before_event, status, notes
    ("T-01", "Venue shortlist agreed", "Venue", "Alex Rivera", 270, "Complete", "EXAMPLE — three venues compared."),
    ("T-02", "Call for speakers opens", "Speakers", "Jordan Blake", 240, "Complete", "EXAMPLE — linked from the summit speak page."),
    ("T-03", "Sponsor prospectus published", "Sponsors", "Sam Okonkwo", 210, "Complete", "EXAMPLE"),
    ("T-04", "Registration opens", "Registrations", "Riley Chen", 180, "Complete", "EXAMPLE"),
    ("T-05", "Call for speakers closes", "Speakers", "Jordan Blake", 150, "Complete", "EXAMPLE — a key deadline on the Timeline tab."),
    ("T-06", "Speaker review complete", "Speakers", "Jordan Blake", 120, "In progress", "EXAMPLE — deliberately overdue to demonstrate the flag."),
    ("T-07", "Early-bird registration ends", "Registrations", "Riley Chen", 100, "Not started", "EXAMPLE"),
    ("T-08", "Promotion campaign starts", "Promotion", "Riley Chen", 90, "Not started", "EXAMPLE — another key deadline."),
    ("T-09", "Speakers confirmed", "Speakers", "Jordan Blake", 80, "In progress", "EXAMPLE"),
    ("T-10", "Agenda locked", "Agenda", "Jordan Blake", 70, "Not started", "EXAMPLE — a key deadline on the Timeline tab."),
    ("T-11", "Sponsor deliverables confirmed", "Sponsors", "Sam Okonkwo", 45, "Not started", "EXAMPLE — logos, booths, sessions."),
    ("T-12", "Run of show locked", "Agenda", "Alex Rivera", 14, "Not started", "EXAMPLE"),
    ("T-13", "Day-of briefing", "Venue", "Alex Rivera", 1, "Not started", "EXAMPLE"),
    ("T-14", "Post-event survey sent", "Post-event", "Riley Chen", -2, "Not started", "EXAMPLE — due two days after the event."),
    ("T-15", "Recordings published", "Post-event", "Alex Rivera", -14, "Not started", "EXAMPLE"),
]

SPEAKERS = [
    # id, status, name, email, org, country, tz, title, track, bio, headshot, slides, submitted, notes
    ("SP-01", "Confirmed", "Morgan Patel", "morgan.patel@example.com", "Cedar Brook Mutual", "United States", "America/New_York", "Building a control library that engineers will actually use", "Engineering", "Yes", "Yes", "Yes", "2026-08-12", "EXAMPLE"),
    ("SP-02", "Confirmed", "Jamie Fontaine", "jamie.fontaine@example.com", "Harbourlight Bank", "Canada", "America/Toronto", "Evidence packs without the scavenger hunt", "Assurance", "Yes", "Yes", "No", "2026-08-20", "EXAMPLE — slides still outstanding."),
    ("SP-03", "Confirmed", "Casey Nguyen", "casey.nguyen@example.com", "Lumen Terrace", "United States", "America/Los_Angeles", "Opening keynote: GRC that ships", "Leadership", "Yes", "Yes", "Yes", "2026-07-02", "EXAMPLE"),
    ("SP-04", "Confirmed", "Drew Mensah", "drew.mensah@example.com", "Okra Systems", "United Kingdom", "Europe/London", "Policy as code, without boiling the ocean", "Engineering", "Yes", "No", "No", "2026-08-28", "EXAMPLE — headshot and slides outstanding."),
    ("SP-05", "Confirmed", "Quinn Alvarez", "quinn.alvarez@example.com", "Northshore Civic", "United States", "America/Chicago", "Audit-ready pull requests", "Assurance", "Yes", "Yes", "Yes", "2026-09-04", "EXAMPLE"),
    ("SP-06", "Confirmed", "Avery Koh", "avery.koh@example.com", "Independent", "Singapore", "Asia/Singapore", "Running a community of practice across time zones", "Leadership", "Yes", "Yes", "No", "2026-07-18", "EXAMPLE"),
    ("SP-07", "Confirmed", "Taylor Brooks", "taylor.brooks@example.com", "Pine Court Analytics", "United States", "America/Denver", "Workshop: threat modelling a control framework", "Workshop", "Yes", "Yes", "Yes", "2026-09-15", "EXAMPLE"),
    ("SP-08", "Confirmed", "Cameron Ellis", "cameron.ellis@example.com", "Blue Harbor Security", "United States", "America/New_York", "What I learned automating vendor reviews", "Engineering", "Yes", "Yes", "Yes", "2026-09-22", "EXAMPLE"),
    ("SP-09", "Accepted", "Riley Sen", "riley.sen@example.com", "Maple Street Labs", "Australia", "Australia/Sydney", "Translating attestations into tickets", "Assurance", "Yes", "Yes", "No", "2026-10-01", "EXAMPLE — accepted, awaiting confirmation."),
    ("SP-10", "Accepted", "Jordan Ike", "jordan.ike@example.com", "Public-sector (example)", "Germany", "Europe/Berlin", "A board pack that does not put the board to sleep", "Leadership", "No", "No", "No", "2026-10-08", "EXAMPLE — bio, headshot and slides outstanding."),
    ("SP-11", "Accepted", "Samira Cole", "samira.cole@example.com", "Larkspur Compliance", "United States", "America/New_York", "Workshop: writing an OSCAL catalog from a PDF", "Workshop", "Yes", "No", "No", "2026-10-11", "EXAMPLE"),
    ("SP-12", "Under review", "Noah Briggs", "noah.briggs@example.com", "Red Elm Training", "United States", "America/Chicago", "Teaching engineers to read a control like a ticket", "Leadership", "Yes", "Yes", "No", "2026-10-18", "EXAMPLE"),
    ("SP-13", "Under review", "Priya Raman", "priya.raman@example.com", "Independent", "India", "Asia/Kolkata", "Continuous control monitoring on a shoestring", "Engineering", "Yes", "No", "No", "2026-10-20", "EXAMPLE"),
    ("SP-14", "Under review", "Elliot Voss", "elliot.voss@example.com", "Harbor & Wren", "Netherlands", "Europe/Amsterdam", "Sampling, but make it automatable", "Assurance", "No", "No", "No", "2026-10-22", "EXAMPLE"),
    ("SP-15", "Under review", "Chris Adeyemi", "chris.adeyemi@example.com", "Independent", "Nigeria", "Africa/Lagos", "Standing up a trust-center page from scratch", "Engineering", "Yes", "Yes", "No", "2026-10-25", "EXAMPLE"),
    ("SP-16", "Proposed", "Harper Lind", "harper.lind@example.com", "Atlas Frame Systems", "United States", "America/New_York", "From questionnaire hell to a reusable evidence graph", "Assurance", "Yes", "No", "No", "2026-11-02", "EXAMPLE"),
    ("SP-17", "Proposed", "Mei Zhao", "mei.zhao@example.com", "Independent", "Canada", "America/Vancouver", "Facilitating a tabletop that engineers attend", "Workshop", "Yes", "Yes", "No", "2026-11-05", "EXAMPLE"),
    ("SP-18", "Proposed", "Luis Ortega", "luis.ortega@example.com", "North Bridge Cloud", "Spain", "Europe/Madrid", "Identity reviews that finish in a week, not a quarter", "Engineering", "No", "No", "No", "2026-11-08", "EXAMPLE"),
    ("SP-19", "Proposed", "Dana Ruiz", "dana.ruiz@example.com", "Independent", "Mexico", "America/Mexico_City", "Measuring control health without vanity metrics", "Assurance", "Yes", "No", "No", "2026-11-10", "EXAMPLE"),
    ("SP-20", "Proposed", "Kit Okafor", "kit.okafor@example.com", "Civic example org", "Ireland", "Europe/Dublin", "How we briefed counsel without slowing the release", "Leadership", "Yes", "Yes", "No", "2026-11-12", "EXAMPLE"),
    ("SP-21", "Declined", "Robin Shaw", "robin.shaw@example.com", "Example Vendor Co", "United States", "America/New_York", "A product pitch disguised as a talk", "Engineering", "Yes", "Yes", "No", "2026-09-01", "EXAMPLE — declined, out of scope."),
    ("SP-22", "Withdrawn", "Pat Green", "pat.green@example.com", "Independent", "United Kingdom", "Europe/London", "TBC — speaker withdrew", "Leadership", "No", "No", "No", "2026-08-15", "EXAMPLE — withdrawn after acceptance window."),
]

# Agenda sessions (16 planned slots) plus breaks / lunch / housekeeping.
# day_offset 0 = placeholder event date, 1 = the next day (EXAMPLE 2-day structure).
AGENDA = [
    # id, day_offset, start, end, track, room, type, title, speaker, sp_id, status, notes
    ("A-00", 0, "09:00", "09:20", "Plenary", "Main hall", "Housekeeping", "Opening & welcome", "Avery Koh", "SP-06", "Filled", "EXAMPLE — not counted as a planned session slot."),
    ("A-01", 0, "09:20", "10:10", "Plenary", "Main hall", "Keynote", "Opening keynote: GRC that ships", "Casey Nguyen", "SP-03", "Filled", "EXAMPLE"),
    ("A-02", 0, "10:10", "10:30", "—", "Foyer", "Break", "Morning break", "", "", "Break", "EXAMPLE — not counted as a session slot."),
    ("A-03", 0, "10:30", "11:15", "Assurance", "Room A", "Talk", "Evidence packs without the scavenger hunt", "Jamie Fontaine", "SP-02", "Filled", "EXAMPLE"),
    ("A-04", 0, "10:30", "11:15", "Engineering", "Room B", "Talk", "Building a control library that engineers will actually use", "Morgan Patel", "SP-01", "Filled", "EXAMPLE"),
    ("A-05", 0, "11:20", "12:05", "Leadership", "Room A", "Talk", "A board pack that does not put the board to sleep", "Jordan Ike", "SP-10", "Tentative", "EXAMPLE — speaker accepted, not yet confirmed."),
    ("A-06", 0, "11:20", "12:05", "Workshop", "Studio", "Workshop", "Workshop: writing an OSCAL catalog from a PDF", "Samira Cole", "SP-11", "Tentative", "EXAMPLE"),
    ("A-07", 0, "12:05", "13:05", "—", "Foyer", "Break", "Lunch", "", "", "Break", "EXAMPLE — not counted as a session slot."),
    ("A-08", 0, "13:05", "13:50", "Assurance", "Room A", "Talk", "Audit-ready pull requests", "Quinn Alvarez", "SP-05", "Filled", "EXAMPLE"),
    ("A-09", 0, "13:05", "13:50", "Engineering", "Room B", "Talk", "TBC — slot unfilled", "", "", "Unfilled", "EXAMPLE — unfilled slot."),
    ("A-10", 0, "13:55", "14:40", "Leadership", "Room A", "Talk", "TBC — slot unfilled", "", "", "Unfilled", "EXAMPLE — unfilled slot."),
    ("A-11", 0, "13:55", "14:40", "Workshop", "Studio", "Workshop", "Workshop: threat modelling a control framework", "Taylor Brooks", "SP-07", "Filled", "EXAMPLE"),
    ("A-12", 0, "14:40", "15:00", "—", "Foyer", "Break", "Afternoon break", "", "", "Break", "EXAMPLE"),
    ("A-13", 0, "15:00", "15:50", "Plenary", "Main hall", "Panel", "Panel: what I wish I had automated sooner", "Cameron Ellis; Jamie Fontaine; Drew Mensah", "SP-08; SP-02; SP-04", "Filled", "EXAMPLE"),
    ("A-14", 0, "15:50", "16:10", "Plenary", "Main hall", "Housekeeping", "Day 1 close", "Avery Koh", "SP-06", "Filled", "EXAMPLE — not counted as a session slot."),
    ("A-15", 1, "09:00", "09:15", "Plenary", "Main hall", "Housekeeping", "Welcome back", "Avery Koh", "SP-06", "Filled", "EXAMPLE — not counted as a session slot."),
    ("A-16", 1, "09:15", "10:00", "Plenary", "Main hall", "Keynote", "Running a community of practice across time zones", "Avery Koh", "SP-06", "Filled", "EXAMPLE"),
    ("A-17", 1, "10:00", "10:20", "—", "Foyer", "Break", "Morning break", "", "", "Break", "EXAMPLE"),
    ("A-18", 1, "10:20", "11:05", "Assurance", "Room A", "Talk", "Translating attestations into tickets", "Riley Sen", "SP-09", "Filled", "EXAMPLE"),
    ("A-19", 1, "10:20", "11:05", "Engineering", "Room B", "Talk", "TBC — slot unfilled", "", "", "Unfilled", "EXAMPLE — unfilled slot."),
    ("A-20", 1, "11:10", "11:55", "Leadership", "Room A", "Talk", "Policy as code, without boiling the ocean", "Drew Mensah", "SP-04", "Filled", "EXAMPLE"),
    ("A-21", 1, "11:10", "11:55", "Workshop", "Studio", "Workshop", "TBC — workshop hold", "Mei Zhao", "SP-17", "Tentative", "EXAMPLE — proposed speaker, not yet accepted."),
    ("A-22", 1, "12:00", "12:30", "Plenary", "Main hall", "Keynote", "Closing conversation", "Casey Nguyen", "SP-03", "Filled", "EXAMPLE"),
]

SPONSORS = [
    ("SN-01", "Cedar & Pike Advisors", "Committed", "Gold", 15000, 15000, "Logo, booth, one lightning talk, attendee list opt-in (policy TBC)", "In progress", "Sam Okonkwo", "EXAMPLE"),
    ("SN-02", "Blue Harbor Security", "Committed", "Silver", 8000, 8000, "Logo, booth, tote-bag mention", "Not started", "Sam Okonkwo", "EXAMPLE"),
    ("SN-03", "Larkspur Compliance", "Committed", "Silver", 8000, 8000, "Logo, booth", "Not started", "Sam Okonkwo", "EXAMPLE"),
    ("SN-04", "Maple Street Labs", "Committed", "Community", 2500, 2500, "Logo on community slide", "Complete", "Sam Okonkwo", "EXAMPLE"),
    ("SN-05", "North Bridge Cloud", "Proposal", "Gold", 15000, 0, "Logo, booth, one lightning talk", "Not started", "Sam Okonkwo", "EXAMPLE — proposal sent, not yet committed."),
    ("SN-06", "Atlas Frame Systems", "Conversation", "Title", 25000, 0, "Title naming, keynote intro, booth, lanyard", "Not started", "Sam Okonkwo", "EXAMPLE — early conversation."),
    ("SN-07", "Pine Court Analytics", "Conversation", "Community", 2500, 0, "Logo on community slide", "Not started", "Sam Okonkwo", "EXAMPLE"),
    ("SN-08", "Red Elm Training", "Prospect", "Silver", 8000, 0, "Logo, booth, workshop underwrite", "Not started", "Sam Okonkwo", "EXAMPLE"),
    ("SN-09", "Harbor & Wren", "Declined", "Gold", 15000, 0, "—", "—", "Sam Okonkwo", "EXAMPLE — declined, timing."),
]

BUDGET = [
    ("B-01", "Venue", "Main hall deposit and remainder", 12000, 2000, "Alex Rivera", "Deposit paid. EXAMPLE"),
    ("B-02", "Catering", "Lunch, breaks, dietary buffer", 8000, 0, "Alex Rivera", "EXAMPLE"),
    ("B-03", "AV and recording", "Mics, livestream, two room kits", 4500, 0, "Alex Rivera", "EXAMPLE"),
    ("B-04", "Speaker travel", "A capped contribution, not full cost", 6000, 0, "Jordan Blake", "EXAMPLE"),
    ("B-05", "Software and tools", "Registration, captioning, forms", 1200, 480, "Riley Chen", "EXAMPLE — annual tools already partly paid."),
    ("B-06", "Swag", "Badges, lanyards, modest merch", 2500, 0, "Riley Chen", "EXAMPLE"),
    ("B-07", "Marketing", "Ads, design, closed captions on promo", 3000, 750, "Riley Chen", "EXAMPLE"),
    ("B-08", "Insurance", "Event liability", 800, 800, "Alex Rivera", "EXAMPLE — paid."),
    ("B-09", "Accessibility", "Captions, quiet room, travel support fund", 1000, 0, "Alex Rivera", "EXAMPLE"),
    ("B-10", "Post-event", "Editing and hosting recordings", 1500, 0, "Alex Rivera", "EXAMPLE"),
    ("B-11", "Volunteers", "Meals and thank-you gifts", 800, 0, "Alex Rivera", "EXAMPLE"),
    ("B-12", "Contingency", "Ten-percent-ish reserve", 2500, 0, "Alex Rivera", "EXAMPLE"),
]

TASKS = [
    ("K-01", "Send second-round speaker questions", "Jordan Blake", 110, "Done", "Speakers", "EXAMPLE"),
    ("K-02", "Finish scoring remaining proposals", "Jordan Blake", 120, "In progress", "Speakers", "EXAMPLE — overdue on purpose, to demonstrate the flag."),
    ("K-03", "Book captioning vendor", "Alex Rivera", 60, "Open", "Venue", "EXAMPLE"),
    ("K-04", "Draft week-of run of show", "Alex Rivera", 21, "Open", "Agenda", "EXAMPLE"),
    ("K-05", "Design early-bird reminder email", "Riley Chen", 110, "In progress", "Promotion", "EXAMPLE"),
    ("K-06", "Share sponsor deliverable checklist", "Sam Okonkwo", 50, "Open", "Sponsors", "EXAMPLE"),
    ("K-07", "Confirm dietary-requirement question on the form", "Riley Chen", 160, "Done", "Registrations", "EXAMPLE"),
    ("K-08", "Publish code of conduct on the event page", "Alex Rivera", 170, "Done", "Venue", "EXAMPLE"),
    ("K-09", "Request two more Gold conversations", "Sam Okonkwo", 80, "Open", "Sponsors", "EXAMPLE"),
    ("K-10", "Choose session-recording release policy", "Alex Rivera", 70, "Blocked", "Agenda", "EXAMPLE — waiting on a legal review."),
]

RISKS = [
    ("R-01", "Agenda still has unfilled technical slots close to lock date", "Medium", "High", "Jordan Blake", "Open", "Keep a waitlist; convert one accepted speaker; shorten the day if needed. EXAMPLE"),
    ("R-02", "Sponsor revenue lands short of target", "Medium", "High", "Sam Okonkwo", "Mitigating", "Pipeline two Gold conversations; have a reduced-budget plan. EXAMPLE"),
    ("R-03", "Captioning or AV vendor unavailable in March", "Low", "High", "Alex Rivera", "Open", "Get quotes from two vendors by mid-December. EXAMPLE"),
    ("R-04", "Registration pace slower than the early-bird plan", "Medium", "Medium", "Riley Chen", "Open", "Watch the weekly number; bring promotion start forward if needed. EXAMPLE"),
    ("R-05", "A confirmed keynote withdraws", "Low", "High", "Jordan Blake", "Closed", "Backup speaker identified in the accepted pool. EXAMPLE — treated as closed for now."),
]

POST_EVENT = [
    # This is simulated post-event data so the tab and charts have a shape.
    # id, session, registered, attended, feedback_avg, feedback_n, views, notes
    ("PE-00", "Event overall (not a session)", 92, 81, 4.4, 47, 0, "EXAMPLE — overall row. Recording views roll up from sessions."),
    ("PE-01", "Opening keynote: GRC that ships", 92, 81, 4.7, 44, 310, "EXAMPLE — simulated post-event figures."),
    ("PE-02", "Evidence packs without the scavenger hunt", 48, 41, 4.5, 22, 180, "EXAMPLE"),
    ("PE-03", "Building a control library that engineers will actually use", 51, 44, 4.6, 25, 210, "EXAMPLE"),
    ("PE-04", "Audit-ready pull requests", 40, 33, 4.3, 18, 140, "EXAMPLE"),
    ("PE-05", "Workshop: threat modelling a control framework", 28, 26, 4.8, 20, 95, "EXAMPLE"),
    ("PE-06", "Panel: what I wish I had automated sooner", 80, 70, 4.4, 31, 260, "EXAMPLE"),
    ("PE-07", "Running a community of practice across time zones", 74, 61, 4.2, 27, 175, "EXAMPLE"),
    ("PE-08", "Closing conversation", 70, 58, 4.5, 24, 150, "EXAMPLE"),
]


FIRST_NAMES = [
    "Alex", "Blake", "Casey", "Drew", "Eden", "Finley", "Gray", "Harper",
    "Indigo", "Jules", "Kendall", "Logan", "Marlow", "Noel", "Oak", "Parker",
    "Quinn", "Reese", "Shay", "Tatum", "Uma", "Val", "Wren", "Yael", "Zion",
    "Amir", "Bella", "Cora", "Dev", "Elena", "Farah",
]
LAST_NAMES = [
    "Adler", "Bennett", "Choi", "Das", "Ellis", "Farouk", "Garcia", "Haddad",
    "Inoue", "Jensen", "Khan", "Lang", "Moreau", "Nilsen", "Owens", "Park",
    "Quincy", "Rostova", "Sato", "Turner", "Udo", "Vega", "Walsh", "Young",
    "Zimmerman", "Berg", "Costa", "Diaz",
]
COUNTRIES = [
    ("United States", "America/New_York"),
    ("United States", "America/Chicago"),
    ("United States", "America/Los_Angeles"),
    ("United States", "America/Denver"),
    ("Canada", "America/Toronto"),
    ("Canada", "America/Vancouver"),
    ("United Kingdom", "Europe/London"),
    ("Germany", "Europe/Berlin"),
    ("Netherlands", "Europe/Amsterdam"),
    ("Ireland", "Europe/Dublin"),
    ("Australia", "Australia/Sydney"),
    ("Singapore", "Asia/Singapore"),
    ("India", "Asia/Kolkata"),
    ("Spain", "Europe/Madrid"),
    ("France", "Europe/Paris"),
    ("Brazil", "America/Sao_Paulo"),
]
TICKET_TYPES = [
    ("Early bird", 0.42),
    ("Regular", 0.38),
    ("Speaker", 0.08),
    ("Sponsor", 0.07),
    ("Volunteer", 0.05),
]
SOURCES = [
    ("newsletter", 0.22),
    ("linkedin", 0.20),
    ("slack-community", 0.16),
    ("direct", 0.14),
    ("speaker-share", 0.10),
    ("partner", 0.08),
    ("twitter", 0.06),
    ("google", 0.04),
]
ORG_TYPES = ["Practitioner", "Vendor", "Corporate", "Public sector", "Student", "Independent", "Other"]
REG_STATUSES = [("Registered", 0.93), ("Cancelled", 0.05), ("Waitlist", 0.02)]


def _weighted(rng, pairs):
    names, weights = zip(*pairs)
    return rng.choices(list(names), weights=list(weights), k=1)[0]


def build_registrations(n_registered=92, n_cancelled=5, n_waitlist=3, seed=2027):
    """Fictional registrations. Reproducible. All emails use example.com."""
    rng = random.Random(seed)
    open_date = EVENT_DATE - timedelta(days=180)  # matches Timeline T-04
    # Snapshot "as of" 23 Nov 2026 so the example trend has a clear end.
    as_of = date(2026, 11, 23)
    span = (as_of - open_date).days
    rows = []
    total = n_registered + n_cancelled + n_waitlist
    used_names = set()
    statuses = (["Registered"] * n_registered + ["Cancelled"] * n_cancelled + ["Waitlist"] * n_waitlist)
    rng.shuffle(statuses)
    for i, status in enumerate(statuses, start=1):
        # Ramp: more registrations in later weeks.
        u = rng.random() ** 0.62
        day = open_date + timedelta(days=int(u * span))
        if day > as_of:
            day = as_of
        ticket = _weighted(rng, TICKET_TYPES)
        if status == "Waitlist":
            ticket = "Regular"
        source = _weighted(rng, SOURCES)
        country, tz = COUNTRIES[rng.randrange(len(COUNTRIES))]
        # Bias a little toward US Eastern, since the event is US-based.
        if rng.random() < 0.28:
            country, tz = "United States", "America/New_York"
        while True:
            name = f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}"
            if name not in used_names:
                used_names.add(name)
                break
        slug = name.lower().replace(" ", ".")
        email = f"{slug}.{i:03d}@example.com"
        org_type = rng.choice(ORG_TYPES)
        rows.append((
            f"RG-{i:03d}",
            day,
            ticket,
            status,
            country,
            tz,
            source,
            org_type,
            name,
            email,
            "EXAMPLE DATA",
        ))
    rows.sort(key=lambda r: (r[1], r[0]))
    # Re-number after sort so IDs follow date order.
    renumbered = []
    for i, r in enumerate(rows, start=1):
        renumbered.append((f"RG-{i:03d}",) + r[1:])
    return renumbered


REGISTRATIONS = build_registrations()


