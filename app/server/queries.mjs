// Server-side KPI queries. Each function takes a pg Pool and returns plain JSON.
// Definitions follow the Summary tab formulas in scripts/build_template.py (see AGENTS.md "Workbook conventions").

export async function getConfig(pool) {
  const { rows } = await pool.query("SELECT setting, value FROM config");
  const c = Object.fromEntries(rows.map((r) => [r.setting, r.value]));
  return {
    eventName: c["Event name"] ?? "GRC Engineering Club Summit 2027",
    eventMonth: c["Event month"] ?? null,
    eventDate: c["Event date (placeholder)"] ?? null,
    eventDateIsPlaceholder: true,
    timeZone: c["Time zone"] ?? "America/New_York",
    location: c["Location"] ?? "To be confirmed",
    currency: c["Currency"] ?? "USD",
    registrationTarget: Number(c["Registration target"] ?? 0),
    speakersTarget: Number(c["Confirmed speakers target"] ?? 0),
    sponsorTarget: Number(c["Sponsor revenue target"] ?? 0),
    plannedSlots: Number(c["Planned agenda slots"] ?? 0),
    dataLabel: c["Data label"] ?? "EXAMPLE DATA",
  };
}

const ratio = (a, b) => (b > 0 ? Math.round((a / b) * 10000) / 10000 : null);

export async function getKpis(pool) {
  const cfg = await getConfig(pool);
  const [days, regs, spk, spon, bud, tasks, ms, agenda, fb, risks] = await Promise.all([
    pool.query(
      `SELECT ($1::date - (now() AT TIME ZONE $2)::date) AS days_to_event,
              (now() AT TIME ZONE $2)::date::text AS today`, [cfg.eventDate, cfg.timeZone]),
    pool.query(
      `WITH today AS (SELECT (now() AT TIME ZONE $1)::date AS d)
       SELECT count(*) FILTER (WHERE status = 'Registered')                       AS registered,
              count(*) FILTER (WHERE status = 'Cancelled')                        AS cancelled,
              count(*) FILTER (WHERE status = 'Waitlist')                         AS waitlist,
              count(*) FILTER (WHERE status = 'Registered' AND registered_date >= (SELECT d FROM today) - 7)  AS last_7d,
              count(*) FILTER (WHERE status = 'Registered' AND registered_date <  (SELECT d FROM today) - 7
                                                           AND registered_date >= (SELECT d FROM today) - 14) AS prev_7d
         FROM registrations`, [cfg.timeZone]),
    pool.query(
      `SELECT count(*) FILTER (WHERE status IN ('Proposed','Under review','Accepted','Confirmed')) AS in_pipeline,
              count(*) FILTER (WHERE status = 'Confirmed') AS confirmed,
              count(*) FILTER (WHERE status = 'Accepted')  AS accepted,
              count(*) FILTER (WHERE status IN ('Accepted','Confirmed') AND NOT bio_received)      AS bios_out,
              count(*) FILTER (WHERE status IN ('Accepted','Confirmed') AND NOT headshot_received) AS headshots_out,
              count(*) FILTER (WHERE status IN ('Accepted','Confirmed') AND NOT slides_received)   AS slides_out
         FROM speakers`),
    pool.query(
      `SELECT count(*) FILTER (WHERE stage = 'Committed') AS committed_count,
              coalesce(sum(amount_committed) FILTER (WHERE stage = 'Committed'), 0) AS committed_amount,
              coalesce(sum(amount_asked) FILTER (WHERE stage IN ('Prospect','Conversation','Proposal')), 0) AS open_pipeline
         FROM sponsors`),
    pool.query(`SELECT coalesce(sum(budgeted),0) AS budgeted, coalesce(sum(spent),0) AS spent FROM budget_lines`),
    pool.query(
      `SELECT count(*) FILTER (WHERE status <> 'Done') AS open,
              count(*) FILTER (WHERE status <> 'Done' AND due_date < (now() AT TIME ZONE $1)::date) AS overdue
         FROM tasks`, [cfg.timeZone]),
    pool.query(
      `SELECT count(*) AS total,
              count(*) FILTER (WHERE status = 'Complete') AS complete,
              count(*) FILTER (WHERE status <> 'Complete' AND due_date < (now() AT TIME ZONE $1)::date) AS overdue
         FROM milestones`, [cfg.timeZone]),
    pool.query(
      `SELECT count(*) FILTER (WHERE status = 'Filled'    AND session_type NOT IN ('Break','Housekeeping')) AS filled,
              count(*) FILTER (WHERE status = 'Tentative' AND session_type NOT IN ('Break','Housekeeping')) AS tentative,
              count(*) FILTER (WHERE status = 'Unfilled'  AND session_type NOT IN ('Break','Housekeeping')) AS unfilled
         FROM agenda`),
    pool.query(`SELECT score, responses, attended, registered, no_shows FROM feedback WHERE id = 'PE-00'`),
    pool.query(`SELECT count(*) FILTER (WHERE status IN ('Open','Mitigating')) AS open FROM risks`),
  ]);

  const r = regs.rows[0], s = spk.rows[0], sp = spon.rows[0], b = bud.rows[0];
  const n = (v) => Number(v ?? 0);
  const overall = fb.rows[0];
  return {
    event: cfg,
    today: days.rows[0].today,
    kpis: {
      days_to_event: n(days.rows[0].days_to_event),
      registrations: {
        total: n(r.registered), target: cfg.registrationTarget, vs_target: ratio(n(r.registered), cfg.registrationTarget),
        last_7d: n(r.last_7d), prev_7d: n(r.prev_7d), cancelled: n(r.cancelled), waitlist: n(r.waitlist),
      },
      speakers: {
        confirmed: n(s.confirmed), target: cfg.speakersTarget, vs_target: ratio(n(s.confirmed), cfg.speakersTarget),
        in_pipeline: n(s.in_pipeline), accepted: n(s.accepted),
        bios_outstanding: n(s.bios_out), headshots_outstanding: n(s.headshots_out), slides_outstanding: n(s.slides_out),
      },
      sponsorship: {
        committed_amount: n(sp.committed_amount), committed_count: n(sp.committed_count), target: cfg.sponsorTarget,
        vs_target: ratio(n(sp.committed_amount), cfg.sponsorTarget), open_pipeline: n(sp.open_pipeline), currency: cfg.currency,
      },
      budget: {
        budgeted: n(b.budgeted), spent: n(b.spent), remaining: n(b.budgeted) - n(b.spent),
        spent_vs_budget: ratio(n(b.spent), n(b.budgeted)), currency: cfg.currency,
      },
      agenda: { planned: cfg.plannedSlots, filled: n(agenda.rows[0].filled), tentative: n(agenda.rows[0].tentative), unfilled: n(agenda.rows[0].unfilled) },
      tasks: { open: n(tasks.rows[0].open), overdue: n(tasks.rows[0].overdue) },
      milestones: { total: n(ms.rows[0].total), complete: n(ms.rows[0].complete), overdue: n(ms.rows[0].overdue) },
      risks_open: n(risks.rows[0].open),
      feedback: overall ? {
        score: Number(overall.score), responses: n(overall.responses), attended: n(overall.attended),
        registered: n(overall.registered), no_show_rate: ratio(n(overall.no_shows), n(overall.registered)), simulated: true,
      } : null,
    },
  };
}

export async function getRegistrationSeries(pool) {
  const { rows } = await pool.query(
    `SELECT registered_date::text AS date, count(*)::int AS n
       FROM registrations WHERE status = 'Registered'
      GROUP BY registered_date ORDER BY registered_date`);
  let total = 0;
  return rows.map((r) => ({ date: r.date, count: r.n, cumulative: (total += r.n) }));
}

export async function getPipeline(pool) {
  const [speakers, sponsors] = await Promise.all([
    pool.query(`SELECT id, status, full_name, organization, track, session_title,
                       bio_received, headshot_received, slides_received FROM speakers ORDER BY id`),
    pool.query(`SELECT id, organization, stage, tier, amount_asked::float AS amount_asked,
                       amount_committed::float AS amount_committed, currency FROM sponsors ORDER BY id`),
  ]);
  return { speakers: speakers.rows, sponsors: sponsors.rows };
}

export async function getFeedback(pool) {
  const { rows } = await pool.query(
    `SELECT id, session, registered, attended, no_shows, score::float AS score, responses, recording_views
       FROM feedback ORDER BY id`);
  return { overall: rows.find((r) => r.id === "PE-00") ?? null, sessions: rows.filter((r) => r.id !== "PE-00"), simulated: true };
}

export async function getBudget(pool) {
  const { rows } = await pool.query(
    `SELECT category, sum(budgeted)::float AS budgeted, sum(spent)::float AS spent
       FROM budget_lines GROUP BY category ORDER BY sum(budgeted) DESC`);
  return rows;
}
