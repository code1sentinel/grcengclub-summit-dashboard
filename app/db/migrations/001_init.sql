-- 001_init: tables for the summit dashboard. Mirrors the tabs in template/csv/.
-- The Google Sheet stays the source of truth; this database is an optional extra path.

CREATE TABLE IF NOT EXISTS config (
  setting     text PRIMARY KEY,
  value       text,
  notes       text
);

CREATE TABLE IF NOT EXISTS registrations (
  id              text PRIMARY KEY,
  registered_date date NOT NULL,
  ticket_type     text,
  status          text NOT NULL DEFAULT 'Registered',
  country         text,
  time_zone       text,
  source          text,
  org_type        text,
  attendee_name   text,
  email           text,
  data_label      text NOT NULL DEFAULT 'EXAMPLE DATA',
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS registrations_registered_date_idx ON registrations (registered_date);

CREATE TABLE IF NOT EXISTS speakers (
  id               text PRIMARY KEY,
  status           text NOT NULL,
  full_name        text,
  email            text,
  organization     text,
  country          text,
  time_zone        text,
  session_title    text,
  track            text,
  bio_received     boolean NOT NULL DEFAULT false,
  headshot_received boolean NOT NULL DEFAULT false,
  slides_received  boolean NOT NULL DEFAULT false,
  date_submitted   date,
  notes            text,
  data_label       text NOT NULL DEFAULT 'EXAMPLE DATA'
);

CREATE TABLE IF NOT EXISTS agenda (
  id            text PRIMARY KEY,
  day_label     text,
  slot_date     date,
  start_time    text,
  end_time      text,
  track         text,
  room          text,
  session_type  text,
  session_title text,
  speaker_name  text,
  speaker_id    text,
  status        text,
  notes         text,
  data_label    text NOT NULL DEFAULT 'EXAMPLE DATA'
);

CREATE TABLE IF NOT EXISTS sponsors (
  id                   text PRIMARY KEY,
  organization         text NOT NULL,
  stage                text NOT NULL,
  tier                 text,
  amount_asked         numeric(12,2) NOT NULL DEFAULT 0,
  amount_committed     numeric(12,2) NOT NULL DEFAULT 0,
  currency             text NOT NULL DEFAULT 'USD',
  deliverables         text,
  deliverables_status  text,
  owner                text,
  notes                text
);

CREATE TABLE IF NOT EXISTS budget_lines (
  id          text PRIMARY KEY,
  category    text NOT NULL,
  description text,
  budgeted    numeric(12,2) NOT NULL DEFAULT 0,
  spent       numeric(12,2) NOT NULL DEFAULT 0,
  owner       text,
  notes       text
);

CREATE TABLE IF NOT EXISTS tasks (
  id                text PRIMARY KEY,
  task              text NOT NULL,
  status            text NOT NULL,
  owner             text,
  days_before_event integer,
  due_date          date,
  area              text,
  notes             text
);

CREATE TABLE IF NOT EXISTS milestones (
  id                text PRIMARY KEY,
  milestone         text NOT NULL,
  category          text,
  owner             text,
  days_before_event integer,
  status            text,
  due_date          date,
  notes             text
);

CREATE TABLE IF NOT EXISTS risks (
  id          text PRIMARY KEY,
  risk        text NOT NULL,
  likelihood  text,
  impact      text,
  owner       text,
  status      text,
  mitigation  text
);

-- Post-event feedback. PE-00 is the event-overall row; the rest are sessions.
CREATE TABLE IF NOT EXISTS feedback (
  id                 text PRIMARY KEY,
  session            text NOT NULL,
  registered         integer,
  attended           integer,
  no_shows           integer,
  score              numeric(3,2),
  responses          integer,
  recording_views    integer,
  notes              text,
  data_label         text NOT NULL DEFAULT 'EXAMPLE DATA'
);
