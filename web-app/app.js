/* global window, document */
(function () {
  "use strict";

  var FALLBACK = {
    config: "data/Config.csv",
    timeline: "data/Timeline.csv",
    speakers: "data/Speakers.csv",
    agenda: "data/Agenda.csv",
    registrations: "data/Registrations.csv",
    sponsors: "data/Sponsors.csv",
    budget: "data/Budget.csv",
    tasks: "data/Tasks.csv",
    risks: "data/Risks.csv",
    postEvent: "data/Post-event.csv"
  };

  /**
   * Google Sheets API v4 values:batchGet ranges for Admin view.
   * Registrations is strictly limited to A3:H5000 so columns I (Attendee name)
   * and J (Email) are never requested or downloaded to the browser.
   */
  var SHEETS_BATCH_RANGES = [
    { key: "config", range: "Config!A3:C30" },
    { key: "timeline", range: "Timeline!A3:J200" },
    { key: "speakers", range: "Speakers!A3:O200" },
    { key: "agenda", range: "Agenda!A3:O200" },
    { key: "registrations", range: "Registrations!A3:H5000" },
    { key: "sponsors", range: "Sponsors!A3:K200" },
    { key: "budget", range: "'Budget and tasks'!A4:H50" },
    { key: "tasks", range: "'Budget and tasks'!J4:R60" },
    { key: "risks", range: "'Budget and tasks'!S4:Y40" },
    { key: "postEvent", range: "'Post-event'!A3:J200" }
  ];

  var SHEETS_READONLY_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";

  var PUBLIC_KEYS = ["config", "speakers", "agenda", "registrations", "sponsors"];

  var MOBILE_MQ = "(max-width: 760px)";
  var MOBILE_PROG_CAP = 5;
  var MOBILE_CHIP_CAP = 4;

  var state = {
    activeView: "public",
    selectedDay: "all",
    dayChosen: false,
    expandProgramme: false,
    expandSpeakers: false,
    expandSponsors: false,
    publicData: null,
    liveTabs: {},
    publicSources: [],
    adminData: null,
    adminSource: "example",
    adminLoadedAt: null,
    accessToken: null,
    tokenExpiresAt: 0,
    tokenClient: null,
    tokenClientId: "",
    signingIn: false
  };

  /* -----------------------------------------------------------------------
     Parsing & formatting helpers
     ----------------------------------------------------------------------- */

  function parseCsv(text) {
    var rows = [];
    var row = [];
    var cell = "";
    var inQuotes = false;
    var i;
    var s = text.replace(/^\uFEFF/, "");
    for (i = 0; i < s.length; i++) {
      var ch = s[i];
      if (inQuotes) {
        if (ch === '"') {
          if (s[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell);
        cell = "";
      } else if (ch === "\n") {
        row.push(cell);
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
        cell = "";
      } else if (ch !== "\r") {
        cell += ch;
      }
    }
    if (cell.length || row.length) {
      row.push(cell);
      rows.push(row);
    }
    return matrixToObjects(rows);
  }

  function matrixToObjects(rows) {
    if (!rows || !rows.length) return [];
    var headers = rows[0].map(function (h) { return String(h || "").trim(); });
    return rows.slice(1).filter(function (r) {
      return r.some(function (c) { return String(c == null ? "" : c).trim() !== ""; });
    }).map(function (r) {
      var obj = {};
      headers.forEach(function (h, idx) {
        if (h) obj[h] = r[idx] != null ? String(r[idx]).trim() : "";
      });
      return obj;
    });
  }

  /**
   * Clean rows returned from Google Sheets values:batchGet.
   * Skips template note/totals rows (e.g. row 5 on "Budget and tasks") and
   * blank pre-filled formula rows.
   */
  function cleanSheetRows(key, objects) {
    return objects.filter(function (obj) {
      if (key === "config") return Boolean(obj.Setting);
      if (key === "timeline") return Boolean(obj["Milestone ID"] || obj.Milestone);
      if (key === "speakers") return Boolean(obj["Speaker ID"] || obj["Full name"]);
      if (key === "agenda") return Boolean(obj["Slot ID"] || obj["Session title"]);
      if (key === "registrations") return Boolean(obj["Registration ID"] || obj["Registered date"]);
      if (key === "sponsors") return Boolean(obj["Sponsor ID"] || obj.Organization);
      if (key === "budget") return Boolean(obj["Line ID"]) && String(obj.Category).toUpperCase() !== "TOTAL";
      if (key === "tasks") return Boolean(obj["Task ID"] && obj.Task);
      if (key === "risks") return Boolean(obj["Risk ID"] && obj.Risk);
      if (key === "postEvent") return Boolean(obj.ID || obj.Session);
      return true;
    });
  }

  function truthy(v) {
    var s = String(v == null ? "" : v).trim().toLowerCase();
    return s === "true" || s === "yes" || s === "1";
  }

  function toNumber(v) {
    if (v == null || v === "") return 0;
    var n = Number(String(v).replace(/[$,%\s,]/g, ""));
    return isNaN(n) ? 0 : n;
  }

  function parseDate(v) {
    if (!v) return null;
    var s = String(v).trim();
    if (!s) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      var parts = s.split("-");
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function daysBetween(a, b) {
    var ms = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
      Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    return Math.round(ms / 86400000);
  }

  function today() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function settingMap(configRows) {
    var map = {};
    (configRows || []).forEach(function (r) {
      if (r.Setting) map[r.Setting] = r.Value;
    });
    return map;
  }

  function formatValue(value, unit) {
    if (value === "" || value == null) return "—";
    if (unit === "ratio") return (Number(value) * 100).toFixed(1) + "%";
    if (unit === "currency") {
      var num = Number(value);
      return (num < 0 ? "-$" : "$") + Math.abs(num).toLocaleString("en-US", { maximumFractionDigits: 0 });
    }
    if (unit === "score") return Number(value).toFixed(1);
    if (typeof value === "number") return value.toLocaleString("en-US");
    return String(value);
  }

  function shortDayLabel(raw) {
    var s = String(raw || "").trim();
    return s.replace(/\s*\(example\)\s*$/i, "") || s;
  }

  function formatTime(date) {
    if (!date) return "";
    return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  }

  function formatEventDate(placeholder) {
    var d = parseDate(placeholder);
    if (!d) return placeholder ? String(placeholder) + " (placeholder date)" : "Date to be confirmed";
    var formatted = d.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
    return formatted + " (placeholder date)";
  }

  function formatTz(tz) {
    var s = String(tz || "");
    return s.replace("America/New_York", "US Eastern") || s;
  }

  function isMobile() {
    return window.matchMedia(MOBILE_MQ).matches;
  }

  function getRegisterUrl() {
    var cfg = window.SUMMIT_DASHBOARD_CONFIG || {};
    return cfg.registerUrl ? String(cfg.registerUrl).trim() : "";
  }

  function registerCtaHtml(opts) {
    var url = getRegisterUrl();
    var extra = opts && opts.extraClass ? " " + opts.extraClass : "";
    if (url) {
      return '<a class="btn btn-primary' + extra + '" id="' + escapeHtml(opts.id) +
        '" href="' + escapeHtml(url) + '">Register</a>';
    }
    return '<button type="button" class="btn btn-primary is-soon' + extra +
      '" id="' + escapeHtml(opts.id) + '" disabled>Registration opens soon</button>';
  }

  function isPublicAgendaRow(a) {
    if (!a || a.Status !== "Filled") return false;
    var type = String(a["Session type"] || "");
    if (type === "Break") return false;
    if (type === "Housekeeping") {
      var title = String(a["Session title"] || "").toLowerCase();
      return /opening/.test(title) && !/close|welcome back/.test(title);
    }
    return true;
  }

  function speakerOrgMap(speakers) {
    var map = {};
    (speakers || []).forEach(function (s) {
      if (s["Speaker ID"]) map[s["Speaker ID"]] = s.Organization || "";
    });
    return map;
  }

  function firstSpeakerOrg(row, orgs) {
    var ids = String(row["Speaker ID"] || "").split(";").map(function (id) {
      return id.trim();
    }).filter(Boolean);
    var i;
    for (i = 0; i < ids.length; i++) {
      if (orgs[ids[i]]) return orgs[ids[i]];
    }
    return "";
  }

  function lucideSvg(name) {
    var paths = {
      "log-in": '<path d="m10 17 5-5-5-5"/><path d="M15 12H3"/><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>'
    };
    return '<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (paths[name] || "") + "</svg>";
  }

  function fillEventMeta(prefix, settings) {
    var placeholder = settings["Event date (placeholder)"] || "";
    var location = settings.Location || "To be confirmed";
    var tz = formatTz(settings["Time zone"] || "");
    var dateEl = document.getElementById(prefix + "-event-date");
    var locEl = document.getElementById(prefix + "-event-location");
    var tzEl = document.getElementById(prefix + "-event-tz");
    var subEl = document.getElementById(prefix + "-event-sub");
    if (dateEl) dateEl.textContent = formatEventDate(placeholder);
    if (locEl) locEl.textContent = location;
    if (tzEl) tzEl.textContent = tz;
    if (subEl) {
      subEl.textContent = [settings["Event name"] || "GRC Engineering Club Summit 2027", formatEventDate(placeholder), location, tz]
        .filter(Boolean).join(" · ");
    }
  }

  function statCard(opts) {
    var cls = "card kpi" + (opts.attention ? " is-attention" : "");
    var sub = opts.sub ? " <small>" + escapeHtml(opts.sub) + "</small>" : "";
    var foot = opts.foot ? '<div class="delta">' + escapeHtml(opts.foot) + "</div>" : "";
    return '<article class="' + cls + '">' +
      '<div class="kpi-value">' + escapeHtml(String(opts.value)) + sub + "</div>" +
      '<div class="kpi-label">' + escapeHtml(opts.label) + "</div>" +
      foot +
      "</article>";
  }

  /* -----------------------------------------------------------------------
     KPI calculations
     ----------------------------------------------------------------------- */

  function computeKpis(data, settings) {
    var eventDate = parseDate(settings["Event date (placeholder)"]);
    var now = today();
    var regTarget = toNumber(settings["Registration target"]);
    var speakerTarget = toNumber(settings["Confirmed speakers target"]);
    var sponsorTarget = toNumber(settings["Sponsor revenue target"]);
    var plannedSlots = toNumber(settings["Planned agenda slots"]);

    function count(rows, pred) {
      return (rows || []).filter(pred).length;
    }

    var speakers = data.speakers || [];
    var agenda = data.agenda || [];
    var registrations = data.registrations || [];
    var sponsors = data.sponsors || [];
    var budget = data.budget || [];
    var timeline = data.timeline || [];
    var tasks = data.tasks || [];
    var risks = data.risks || [];
    var postEvent = data.postEvent || [];

    var confirmed = count(speakers, function (s) { return s.Status === "Confirmed"; });
    var accepted = count(speakers, function (s) { return s.Status === "Accepted"; });
    var outstanding = function (field) {
      return count(speakers, function (s) {
        return (s.Status === "Confirmed" || s.Status === "Accepted") && s[field] === "No";
      });
    };

    var filled = count(agenda, function (a) {
      return a.Status === "Filled" && a["Session type"] !== "Housekeeping" && a["Session type"] !== "Break";
    });
    var registered = count(registrations, function (r) { return r.Status === "Registered"; });
    var weekAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
    var last7 = count(registrations, function (r) {
      var d = parseDate(r["Registered date"]);
      return r.Status === "Registered" && d && d >= weekAgo;
    });
    var committedAmt = sponsors.filter(function (s) {
      return s["Pipeline stage"] === "Committed";
    }).reduce(function (sum, s) { return sum + toNumber(s["Amount committed"]); }, 0);

    var budgeted = budget.reduce(function (s, r) { return s + toNumber(r.Budgeted); }, 0);
    var spent = budget.reduce(function (s, r) { return s + toNumber(r.Spent); }, 0);
    var overall = postEvent.filter(function (r) { return r.ID === "PE-00"; })[0];
    var sessions = postEvent.filter(function (r) { return r.ID !== "PE-00"; });
    var recViews = sessions.reduce(function (s, r) { return s + toNumber(r["Recording views"]); }, 0);

    var catalog = {
      days_to_event: eventDate ? daysBetween(now, eventDate) : "",
      milestones_total: timeline.length,
      milestones_complete: count(timeline, function (t) { return t.Status === "Complete"; }),
      milestones_overdue: count(timeline, function (t) {
        var due = parseDate(t["Due date"]);
        return t.Status !== "Complete" && due && due < now;
      }),
      milestones_due_14d: count(timeline, function (t) {
        var due = parseDate(t["Due date"]);
        if (t.Status === "Complete" || !due) return false;
        var d = daysBetween(now, due);
        return d >= 0 && d <= 14;
      }),
      speakers_in_pipeline: count(speakers, function (s) { return s.Status !== "Declined" && s.Status !== "Withdrawn"; }),
      speakers_proposed: count(speakers, function (s) { return s.Status === "Proposed"; }),
      speakers_under_review: count(speakers, function (s) { return s.Status === "Under review"; }),
      speakers_accepted: accepted,
      speakers_confirmed: confirmed,
      speakers_confirmed_vs_target: speakerTarget ? confirmed / speakerTarget : "",
      bios_outstanding: outstanding("Bio received"),
      headshots_outstanding: outstanding("Headshot received"),
      slides_outstanding: outstanding("Slides received"),
      agenda_slots_planned: plannedSlots,
      agenda_slots_filled: filled,
      agenda_slots_tentative: count(agenda, function (a) { return a.Status === "Tentative"; }),
      agenda_slots_unfilled: count(agenda, function (a) { return a.Status === "Unfilled"; }),
      registrations_total: registered,
      registrations_target: regTarget,
      registrations_vs_target: regTarget ? registered / regTarget : "",
      registrations_last_7d: last7,
      registrations_cancelled: count(registrations, function (r) { return r.Status === "Cancelled"; }),
      sponsors_committed_count: count(sponsors, function (s) { return s["Pipeline stage"] === "Committed"; }),
      sponsors_committed_amount: committedAmt,
      sponsors_target: sponsorTarget,
      sponsors_vs_target: sponsorTarget ? committedAmt / sponsorTarget : "",
      budget_budgeted: budgeted,
      budget_spent: spent,
      budget_remaining: budgeted - spent,
      budget_spent_vs_budget: budgeted ? spent / budgeted : "",
      tasks_open: count(tasks, function (t) { return t.Status && t.Status !== "Done"; }),
      tasks_overdue: count(tasks, function (t) {
        var due = parseDate(t["Due date"]);
        return t.Status !== "Done" && due && due < now;
      }),
      risks_open: count(risks, function (r) { return r.Status === "Open" || r.Status === "Mitigating"; }),
      attendance_total: overall ? toNumber(overall.Attended) : 0,
      no_show_rate: overall && toNumber(overall.Registered) ? (toNumber(overall.Registered) - toNumber(overall.Attended)) / toNumber(overall.Registered) : "",
      feedback_score: overall ? toNumber(overall["Feedback score"]) : "",
      recording_views: recViews
    };

    var labels = {
      days_to_event: "Days to event",
      milestones_total: "Milestones on the plan",
      milestones_complete: "Milestones complete",
      milestones_overdue: "Milestones overdue",
      milestones_due_14d: "Milestones due in 14 days",
      speakers_in_pipeline: "Speakers in pipeline",
      speakers_proposed: "Proposals received",
      speakers_under_review: "Under review",
      speakers_accepted: "Accepted (awaiting confirm)",
      speakers_confirmed: "Confirmed speakers",
      speakers_confirmed_vs_target: "Confirmed speakers vs target",
      bios_outstanding: "Bios outstanding",
      headshots_outstanding: "Headshots outstanding",
      slides_outstanding: "Slides outstanding",
      agenda_slots_planned: "Planned agenda slots",
      agenda_slots_filled: "Agenda slots filled",
      agenda_slots_tentative: "Agenda slots tentative",
      agenda_slots_unfilled: "Agenda slots unfilled",
      registrations_total: "Registrations received",
      registrations_target: "Registration target",
      registrations_vs_target: "Registrations vs target",
      registrations_last_7d: "Registrations (last 7 days)",
      registrations_cancelled: "Cancelled registrations",
      sponsors_committed_count: "Sponsors committed",
      sponsors_committed_amount: "Sponsor amount committed",
      sponsors_target: "Sponsor revenue target",
      sponsors_vs_target: "Sponsor amount vs target",
      budget_budgeted: "Total budgeted",
      budget_spent: "Total spent",
      budget_remaining: "Budget remaining",
      budget_spent_vs_budget: "Spent vs budget",
      tasks_open: "Open tasks",
      tasks_overdue: "Overdue tasks",
      risks_open: "Open or mitigating risks",
      attendance_total: "Attendance (post-event)",
      no_show_rate: "No-show rate (post-event)",
      feedback_score: "Feedback score (post-event)",
      recording_views: "Recording views (post-event)"
    };

    var units = {
      days_to_event: "days",
      speakers_confirmed_vs_target: "ratio",
      registrations_vs_target: "ratio",
      sponsors_vs_target: "ratio",
      budget_spent_vs_budget: "ratio",
      no_show_rate: "ratio",
      sponsors_committed_amount: "currency",
      sponsors_target: "currency",
      budget_budgeted: "currency",
      budget_spent: "currency",
      budget_remaining: "currency",
      feedback_score: "score"
    };

    return {
      catalog: catalog,
      labels: labels,
      units: units,
      targets: {
        speakers: speakerTarget,
        registrations: regTarget,
        sponsors: sponsorTarget
      },
      eventDate: eventDate
    };
  }

  /* -----------------------------------------------------------------------
     Shared UI components (GRC Engineering Club design system)
     ----------------------------------------------------------------------- */

  function tagChip(text, extraClass) {
    if (!text) return "";
    return '<span class="tag' + (extraClass ? " " + extraClass : "") + '">' + escapeHtml(text) + "</span>";
  }

  function statusDotClass(status) {
    var s = String(status || "");
    if (/overdue|unfilled|blocked/i.test(s)) return "is-danger";
    if (/complete|filled|committed|confirmed|done|closed/i.test(s)) return "is-ok";
    if (/tentative|progress|open|mitigat|accepted|proposal|conversation/i.test(s)) return "is-warn";
    return "is-muted";
  }

  function statusCell(status) {
    var s = String(status || "—");
    return '<span class="status-cell"><span class="status-dot ' + statusDotClass(s) + '" aria-hidden="true"></span><span>' + escapeHtml(s) + "</span></span>";
  }

  function barList(items, max) {
    var safeMax = max && max > 0 ? max : 1;
    return '<div class="bar-list">' + items.map(function (it) {
      var pct = it.value > 0 ? Math.max(2, Math.min(100, Math.round((it.value / safeMax) * 100))) : 0;
      var fillCls = it.primary ? " is-primary" : (it.danger ? " is-danger" : "");
      return '<div class="bar-row">' +
        '<div class="bar-label" title="' + escapeHtml(it.label) + '">' + escapeHtml(it.label) + "</div>" +
        '<div class="bar-track"><div class="bar-fill' + fillCls + '" style="width:' + pct + '%"></div></div>' +
        '<div class="bar-value">' + escapeHtml(String(it.display != null ? it.display : it.value)) + "</div>" +
        "</div>";
    }).join("") + "</div>";
  }

  function budgetBars(items, max) {
    var safeMax = max && max > 0 ? max : 1;
    return '<div class="budget-list">' + items.map(function (it) {
      var pct = it.value > 0 ? Math.max(2, Math.min(100, Math.round((it.value / safeMax) * 100))) : 0;
      var fillCls = it.primary ? " is-primary" : (it.danger ? " is-alert" : "");
      return '<div class="budget-row" title="' + escapeHtml(it.label) + '">' +
        '<div class="budget-meta"><span class="label">' + escapeHtml(it.label) +
        '</span><span class="value">' + escapeHtml(String(it.display != null ? it.display : it.value)) +
        "</span></div>" +
        '<div class="track"><span class="' + fillCls + '" style="width:' + pct + '%"></span></div>' +
        "</div>";
    }).join("") + "</div>";
  }

  function weeklyBuckets(registrations) {
    var counts = {};
    (registrations || []).forEach(function (r) {
      if (r.Status !== "Registered") return;
      var key = r["Registered date"];
      if (!key) return;
      counts[key] = (counts[key] || 0) + 1;
    });
    var keys = Object.keys(counts).sort();
    if (!keys.length) return [];

    var weeks = [];
    var weekMap = {};
    keys.forEach(function (k) {
      var d = parseDate(k);
      if (!d) return;
      var start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
      var y = start.getFullYear();
      var m = String(start.getMonth() + 1).padStart(2, "0");
      var day = String(start.getDate()).padStart(2, "0");
      var wk = y + "-" + m + "-" + day;
      if (!weekMap[wk]) {
        weekMap[wk] = { label: wk, value: 0 };
        weeks.push(weekMap[wk]);
      }
      weekMap[wk].value += counts[k];
    });
    weeks.sort(function (a, b) { return a.label < b.label ? -1 : 1; });
    return weeks;
  }

  function trendChart(registrations, target) {
    var weeks = weeklyBuckets(registrations);
    if (!weeks.length) return '<p class="empty-state">No registration dates to chart.</p>';

    var running = 0;
    var series = weeks.map(function (wk) {
      running += wk.value;
      return { label: wk.label, count: wk.value, cumulative: running };
    });
    var dataMax = series[series.length - 1].cumulative;
    var showTarget = target && target > 0;
    var max = Math.max(dataMax, showTarget ? target : 0, 1);
    var w = 1000;
    var h = 180;
    var padLeft = 48;
    var padRight = showTarget ? 88 : 20;
    var padTop = 16;
    var padBottom = 28;
    var plotW = w - padLeft - padRight;
    var plotH = h - padTop - padBottom;
    var step = plotW / Math.max(series.length, 1);

    function yPos(v) {
      return padTop + plotH - (v / max) * plotH;
    }

    var points = series.map(function (wk, i) {
      var x = padLeft + step * i + step / 2;
      return { x: x, y: yPos(wk.cumulative), v: wk.cumulative, c: wk.count, l: wk.label };
    });

    var ticks = [0, 0.5, 1].map(function (f) { return Math.round(max * f); });
    var grid = ticks.map(function (val) {
      var y = yPos(val);
      return '<line class="chart-grid-line" x1="' + padLeft + '" y1="' + y + '" x2="' + (w - padRight) + '" y2="' + y + '"></line>' +
        '<text class="chart-axis-label" x="' + (padLeft - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + escapeHtml(String(val)) + "</text>";
    }).join("");

    var line = points.map(function (p, i) {
      return (i ? "L" : "M") + p.x.toFixed(1) + "," + p.y.toFixed(1);
    }).join(" ");
    var area = line + " L" + points[points.length - 1].x.toFixed(1) + "," + (padTop + plotH) +
      " L" + points[0].x.toFixed(1) + "," + (padTop + plotH) + " Z";

    var labelIndices = [0];
    if (points.length > 2) labelIndices.push(Math.floor((points.length - 1) / 2));
    if (points.length > 1) labelIndices.push(points.length - 1);
    var xLabels = labelIndices.map(function (idx) {
      var p = points[idx];
      return '<text class="chart-axis-label" x="' + p.x.toFixed(1) + '" y="' + (h - 6) + '" text-anchor="middle">' +
        escapeHtml(p.l.slice(5)) + "</text>";
    }).join("");

    var targetEl = "";
    if (showTarget) {
      var ty = yPos(target);
      targetEl = '<line class="chart-target" x1="' + padLeft + '" x2="' + (w - padRight) + '" y1="' + ty + '" y2="' + ty + '"></line>' +
        '<text class="chart-target-label" x="' + (w - padRight + 8) + '" y="' + (ty + 4) + '">Target ' + escapeHtml(String(target)) + "</text>";
    }

    trendChart._seq = (trendChart._seq || 0) + 1;
    var fillId = "reg-fill-" + trendChart._seq;
    return '<svg class="chart" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Cumulative registrations vs target">' +
      '<defs><linearGradient id="' + fillId + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#E8650A" stop-opacity=".45"/>' +
      '<stop offset="1" stop-color="#E8650A" stop-opacity="0"/></linearGradient></defs>' +
      grid + xLabels + targetEl +
      '<path d="' + area + '" fill="url(#' + fillId + ')"></path>' +
      '<path class="chart-line" d="' + line + '"></path>' +
      "</svg>";
  }

  /* -----------------------------------------------------------------------
     PUBLIC VIEW rendering
     ----------------------------------------------------------------------- */

  function renderPublicProgramme(agenda, speakers) {
    var filledRows = (agenda || []).filter(isPublicAgendaRow);
    var orgs = speakerOrgMap(speakers);

    // Collect unique day labels in sheet order
    var days = [];
    filledRows.forEach(function (a) {
      var dl = a["Day label"] || "";
      if (dl && days.indexOf(dl) === -1) days.push(dl);
    });

    if (!state.dayChosen) {
      state.selectedDay = (isMobile() && days.length) ? days[0] : "all";
    } else if (state.selectedDay !== "all" && days.indexOf(state.selectedDay) === -1) {
      state.selectedDay = "all";
    }

    var filterRoot = document.getElementById("programme-filters");
    var filterItems = [{ value: "all", label: "All days" }].concat(days.map(function (d) {
      return { value: d, label: shortDayLabel(d) };
    }));
    filterRoot.innerHTML = filterItems.map(function (item) {
      var active = state.selectedDay === item.value;
      return '<button type="button" class="filter-btn' + (active ? " is-active" : "") + '" data-day="' +
        escapeHtml(item.value) + '" aria-pressed="' + (active ? "true" : "false") + '">' +
        escapeHtml(item.label) + "</button>";
    }).join("");

    var visible = state.selectedDay === "all"
      ? filledRows
      : filledRows.filter(function (a) { return a["Day label"] === state.selectedDay; });

    var scopeLabel = state.selectedDay === "all"
      ? "Published programme"
      : shortDayLabel(state.selectedDay);
    document.getElementById("public-programme-meta").textContent =
      scopeLabel + " · " + visible.length + " " + (visible.length === 1 ? "session" : "sessions");

    var tableRoot = document.getElementById("public-programme");
    if (!visible.length) {
      tableRoot.innerHTML = '<p class="empty-state">No published sessions for this day yet.</p>';
      return;
    }

    function sessionRow(a) {
      var org = firstSpeakerOrg(a, orgs);
      var speaker = a["Speaker name"] || "";
      return '<article class="prog-grid-row">' +
        '<div class="prog-time">' + escapeHtml(a.Start) + "–" + escapeHtml(a.End) + "</div>" +
        '<div class="prog-title">' + escapeHtml(a["Session title"]) + "</div>" +
        '<div class="prog-speaker">' +
          (speaker ? '<div class="prog-speaker-name">' + escapeHtml(speaker) + "</div>" : "") +
          (org ? '<div class="cell-sub">' + escapeHtml(org) + "</div>" : "") +
        "</div>" +
        '<div class="prog-room">' + escapeHtml(a.Room || "—") + "</div>" +
        "<div class=\"prog-track\">" + tagChip(a.Track) + "</div>" +
      "</article>";
    }

    var desktopBlocks;
    if (state.selectedDay === "all") {
      desktopBlocks = days.map(function (day) {
        var rows = visible.filter(function (a) { return a["Day label"] === day; });
        if (!rows.length) return "";
        return '<div class="prog-day-block">' +
          '<h3 class="prog-day-label">' + escapeHtml(shortDayLabel(day)) + "</h3>" +
          '<div class="prog-grid-head"><span>Time</span><span>Session</span><span>Speaker</span><span>Room</span><span>Track</span></div>' +
          rows.map(sessionRow).join("") +
          "</div>";
      }).join("");
    } else {
      desktopBlocks =
        '<div class="prog-day-block">' +
        '<div class="prog-grid-head"><span>Time</span><span>Session</span><span>Speaker</span><span>Room</span><span>Track</span></div>' +
        visible.map(sessionRow).join("") +
        "</div>";
    }

    var mobileRows = state.expandProgramme ? visible : visible.slice(0, MOBILE_PROG_CAP);
    var mobileExtra = visible.length - mobileRows.length;
    var lastDay = "";
    var mobileList = mobileRows.map(function (a) {
      var heading = "";
      if (state.selectedDay === "all" && a["Day label"] && a["Day label"] !== lastDay) {
        lastDay = a["Day label"];
        heading = '<h3 class="prog-day-label">' + escapeHtml(shortDayLabel(lastDay)) + "</h3>";
      }
      var sub = [a["Speaker name"], a.Room].filter(Boolean).join(" · ");
      return heading +
        '<article class="prog-row">' +
        '<div class="prog-time">' + escapeHtml(a.Start) + "–" + escapeHtml(a.End) + "</div>" +
        "<div>" +
        '<div class="prog-title">' + escapeHtml(a["Session title"]) + "</div>" +
        (sub ? '<div class="prog-sub">' + escapeHtml(sub) + "</div>" : "") +
        "</div></article>";
    }).join("");
    if (mobileExtra > 0) {
      mobileList += '<button type="button" class="show-more" data-show-all="programme">Show all · +' +
        mobileExtra + " more</button>";
    }

    tableRoot.innerHTML =
      '<div class="prog-desktop">' + desktopBlocks + "</div>" +
      '<div class="prog-mobile">' + mobileList + "</div>";
  }

  function renderPublic(data) {
    var settings = settingMap(data.config);
    var k = computeKpis(data, settings);

    fillEventMeta("public", settings);
    var tagline = settings["Event name"] || "GRC Engineering Club Summit 2027";
    var taglineEl = document.getElementById("public-tagline");
    if (taglineEl) taglineEl.textContent = tagline;
    document.getElementById("public-days-to-event").textContent =
      k.catalog.days_to_event === "" ? "—" : formatValue(k.catalog.days_to_event, "count");
    document.getElementById("public-date-caption").textContent = "days to event";

    document.getElementById("public-register-cta").innerHTML = registerCtaHtml({ id: "btn-register" });
    document.getElementById("sticky-register-cta").innerHTML = registerCtaHtml({ id: "btn-sticky-register" });
    var stickyName = document.getElementById("sticky-event-name");
    var stickyDate = document.getElementById("sticky-date");
    if (stickyName) stickyName.textContent = "anti checkbox summit";
    if (stickyDate) stickyDate.textContent = document.getElementById("public-event-date").textContent;

    var committedSponsors = (data.sponsors || []).filter(function (s) {
      return s["Pipeline stage"] === "Committed";
    });

    renderPublicProgramme(data.agenda, data.speakers);

    var confirmedSpeakers = (data.speakers || []).filter(function (s) {
      return s.Status === "Confirmed";
    });
    document.getElementById("public-speakers-meta").textContent =
      "Confirmed speakers · " + confirmedSpeakers.length + " on programme";
    var speakersRoot = document.getElementById("public-speakers");
    if (!confirmedSpeakers.length) {
      speakersRoot.innerHTML = '<p class="empty-state">No confirmed speakers published yet.</p>';
    } else {
      var speakerCards = confirmedSpeakers.map(function (s) {
        return '<article class="card speaker-card">' +
          '<div class="speaker-name">' + escapeHtml(s["Full name"]) + "</div>" +
          '<div class="speaker-org">' + escapeHtml(s.Organization || "") + "</div>" +
          "</article>";
      }).join("");
      var speakerShown = state.expandSpeakers ? confirmedSpeakers : confirmedSpeakers.slice(0, MOBILE_CHIP_CAP);
      var speakerExtra = confirmedSpeakers.length - speakerShown.length;
      var speakerChips = speakerShown.map(function (s) {
        return '<article class="mini-card">' +
          '<div class="speaker-name">' + escapeHtml(s["Full name"]) + "</div>" +
          '<div class="prog-sub">' + escapeHtml(s.Organization || "") + "</div>" +
          "</article>";
      }).join("");
      if (speakerExtra > 0) {
        speakerChips += '<button type="button" class="show-more" data-show-all="speakers">+' +
          speakerExtra + " more</button>";
      }
      speakersRoot.innerHTML =
        '<div class="speakers-desktop grid-3">' + speakerCards + "</div>" +
        '<div class="speakers-mobile chip-grid">' + speakerChips + "</div>";
    }

    var tierRank = { Title: 0, Gold: 1, Silver: 2, Community: 3 };
    var sortedSponsors = committedSponsors.slice().sort(function (a, b) {
      var ra = tierRank[a.Tier] != null ? tierRank[a.Tier] : 99;
      var rb = tierRank[b.Tier] != null ? tierRank[b.Tier] : 99;
      if (ra !== rb) return ra - rb;
      return String(a.Organization || "").localeCompare(String(b.Organization || ""));
    });
    document.getElementById("public-sponsors-meta").textContent =
      "Confirmed sponsors · " + sortedSponsors.length + (sortedSponsors.length === 1 ? " organisation" : " organisations");
    var sponsorsRoot = document.getElementById("public-sponsors");
    if (!sortedSponsors.length) {
      sponsorsRoot.innerHTML = '<p class="empty-state">No confirmed sponsors published yet.</p>';
    } else {
      var grouped = [];
      sortedSponsors.forEach(function (s) {
        var tier = s.Tier || "Sponsor";
        if (!grouped.length || grouped[grouped.length - 1].tier !== tier) {
          grouped.push({ tier: tier, items: [s] });
        } else {
          grouped[grouped.length - 1].items.push(s);
        }
      });
      var sponsorDesktop = grouped.map(function (g) {
        return '<div class="sponsor-tier">' +
          '<h3 class="sponsor-tier-label">' + escapeHtml(g.tier) + "</h3>" +
          '<div class="sponsor-name-list">' + g.items.map(function (s) {
            return '<span class="sponsor-pill">' + escapeHtml(s.Organization) + "</span>";
          }).join("") + "</div></div>";
      }).join("");
      var sponsorShown = state.expandSponsors ? sortedSponsors : sortedSponsors.slice(0, MOBILE_CHIP_CAP);
      var sponsorExtra = sortedSponsors.length - sponsorShown.length;
      var sponsorChips = sponsorShown.map(function (s) {
        return '<article class="mini-card">' +
          '<div class="sponsor-name">' + escapeHtml(s.Organization) + "</div>" +
          '<div class="prog-sub">' + escapeHtml(s.Tier || "") + "</div>" +
          "</article>";
      }).join("");
      if (sponsorExtra > 0) {
        sponsorChips += '<button type="button" class="show-more" data-show-all="sponsors">+' +
          sponsorExtra + " more</button>";
      }
      sponsorsRoot.innerHTML =
        '<div class="sponsors-desktop">' + sponsorDesktop + "</div>" +
        '<div class="sponsors-mobile chip-grid">' + sponsorChips + "</div>";
    }
  }

  /* -----------------------------------------------------------------------
     ADMIN VIEW rendering
     ----------------------------------------------------------------------- */

  function renderAdmin(data) {
    var settings = settingMap(data.config);
    var k = computeKpis(data, settings);

    // Status strip
    var statusText = document.getElementById("admin-status-text");
    var statusActions = document.getElementById("admin-status-actions");
    if (state.adminSource === "sheets") {
      statusText.innerHTML =
        '<span class="status-cell"><span class="status-dot is-ok" aria-hidden="true"></span><span>Connected to private Google Sheet</span></span>' +
        tagChip("Registrations!A3:H5000") +
        (state.adminLoadedAt ? '<span class="meta">Synced ' + escapeHtml(formatTime(state.adminLoadedAt)) + "</span>" : "");
      statusActions.innerHTML =
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-admin-refresh">Refresh</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-admin-signout">Sign out</button>';
      document.getElementById("btn-admin-refresh").addEventListener("click", handleRefreshPrivateSheet);
      document.getElementById("btn-admin-signout").addEventListener("click", handleSignOut);
    } else {
      var g = getGoogleAuthConfig();
      var partialConfig = Boolean(g.clientId) !== Boolean(g.spreadsheetId);
      var missingKey = g.clientId ? "googleAuth.spreadsheetId" : "googleAuth.clientId";
      var statusLabel = "Previewing Admin view with EXAMPLE DATA";
      var statusBadge = "Fallback mode";
      if (state.adminSource === "published") {
        statusLabel = "Previewing Admin view from published CSV URLs";
        statusBadge = "Published CSV";
      } else if (state.adminSource === "mixed") {
        statusLabel = "Previewing Admin view with published CSVs and EXAMPLE DATA";
        statusBadge = "Published + EXAMPLE";
      }
      var configHint = partialConfig
        ? "Partial Google Sign-In config: add <code>" + missingKey + "</code> in <code>web-app/config.js</code> to enable private Sheet sign-in (see <code>docs/GOOGLE_AUTH_SETUP.md</code>)"
        : "Add <code>googleAuth.clientId</code> and <code>spreadsheetId</code> in <code>web-app/config.js</code> to gate with Google Sign-In (see <code>docs/GOOGLE_AUTH_SETUP.md</code>)";
      statusText.innerHTML =
        '<span class="status-cell"><span class="status-dot is-warn" aria-hidden="true"></span><span>' + escapeHtml(statusLabel) + "</span></span>" +
        '<span class="meta">' + configHint + "</span>";
      statusActions.innerHTML = tagChip(statusBadge);
    }

    fillEventMeta("admin", settings);
    document.getElementById("admin-days-to-event").textContent =
      k.catalog.days_to_event === "" ? "—" : formatValue(k.catalog.days_to_event, "count");
    document.getElementById("admin-date-caption").textContent = "days to event";

    // Headline KPIs driven by Config B14:B18
    var headlineIds = [
      settings["Headline KPI 1"],
      settings["Headline KPI 2"],
      settings["Headline KPI 3"],
      settings["Headline KPI 4"],
      settings["Headline KPI 5"]
    ].filter(function (id) { return id && String(id).trim(); });

    var attentionIds = {
      milestones_overdue: true,
      tasks_overdue: true,
      agenda_slots_unfilled: true,
      risks_open: true
    };
    document.getElementById("admin-kpis").innerHTML = headlineIds.map(function (id) {
      var label = k.labels[id] || id;
      var unit = k.units[id] || "count";
      var value = k.catalog[id];
      var foot = "";
      if (id === "registrations_vs_target") {
        foot = "+" + formatValue(k.catalog.registrations_last_7d, "count") + " this week";
      } else if (id === "speakers_confirmed_vs_target") {
        foot = formatValue(k.catalog.speakers_accepted, "count") + " awaiting";
      } else if (id === "sponsors_vs_target") {
        foot = formatValue(k.catalog.sponsors_committed_count, "count") + " committed";
      } else if (id === "milestones_overdue") {
        foot = formatValue(k.catalog.milestones_due_14d, "count") + " due in 14 days";
      } else if (id === "agenda_slots_unfilled") {
        foot = formatValue(k.catalog.agenda_slots_tentative, "count") + " tentative";
      }
      return statCard({
        label: label,
        value: formatValue(value, unit),
        foot: foot,
        attention: Boolean(attentionIds[id] && Number(value) > 0)
      });
    }).join("");

    var committedSponsors = (data.sponsors || []).filter(function (s) {
      return s["Pipeline stage"] === "Committed";
    });
    var tierCounts = {};
    committedSponsors.forEach(function (s) {
      var t = s.Tier || "Sponsor";
      tierCounts[t] = (tierCounts[t] || 0) + 1;
    });
    var tierOrder = ["Title", "Gold", "Silver", "Community"];
    var extraTiers = Object.keys(tierCounts).filter(function (t) {
      return tierOrder.indexOf(t) === -1;
    }).sort();
    var tierSummary = tierOrder.concat(extraTiers).filter(function (t) { return tierCounts[t]; }).map(function (t) {
      return tierCounts[t] + " " + t;
    }).join(" · ");
    var unfilled = k.catalog.agenda_slots_unfilled;
    document.getElementById("admin-pipeline-kpis").innerHTML = [
      statCard({
        label: "Registrations",
        value: formatValue(k.catalog.registrations_total, "count"),
        sub: k.catalog.registrations_target ? "/ " + formatValue(k.catalog.registrations_target, "count") : "",
        foot: "+" + formatValue(k.catalog.registrations_last_7d, "count") + " this week"
      }),
      statCard({
        label: "Speakers confirmed",
        value: formatValue(k.catalog.speakers_confirmed, "count"),
        sub: k.targets.speakers ? "/ " + formatValue(k.targets.speakers, "count") : "",
        foot: formatValue(k.catalog.speakers_accepted, "count") + " awaiting"
      }),
      statCard({
        label: "Published sessions",
        value: formatValue(k.catalog.agenda_slots_filled, "count"),
        sub: k.catalog.agenda_slots_planned ? "/ " + formatValue(k.catalog.agenda_slots_planned, "count") : "",
        foot: formatValue(unfilled, "count") + " unfilled",
        attention: unfilled > 0
      }),
      statCard({
        label: "Confirmed sponsors",
        value: formatValue(k.catalog.sponsors_committed_count, "count"),
        foot: tierSummary || "Committed organisations"
      })
    ].join("");

    // Speaker pipeline (flat 4px bars, orange on primary Confirmed bar)
    var pipe = [
      { label: "Proposed", value: k.catalog.speakers_proposed },
      { label: "Under review", value: k.catalog.speakers_under_review },
      { label: "Accepted", value: k.catalog.speakers_accepted },
      { label: "Confirmed", value: k.catalog.speakers_confirmed, primary: true }
    ];
    var pipeMax = Math.max.apply(null, pipe.map(function (p) { return p.value; }).concat([1]));
    document.getElementById("speaker-pipeline").innerHTML = barList(pipe, pipeMax) +
      '<p class="card-note">Outstanding for accepted or confirmed: ' +
      '<span class="tabular">' + k.catalog.bios_outstanding + "</span> bios, " +
      '<span class="tabular">' + k.catalog.headshots_outstanding + "</span> headshots, " +
      '<span class="tabular">' + k.catalog.slides_outstanding + "</span> decks.</p>";

    // Agenda slots (flat 4px bars, orange on Filled, danger on Unfilled)
    document.getElementById("agenda-bars").innerHTML = barList([
      { label: "Filled", value: k.catalog.agenda_slots_filled, primary: true },
      { label: "Tentative", value: k.catalog.agenda_slots_tentative },
      { label: "Unfilled", value: k.catalog.agenda_slots_unfilled, danger: true }
    ], k.catalog.agenda_slots_planned || 16) +
      '<p class="card-note">Planned session slots: <span class="tabular">' +
      formatValue(k.catalog.agenda_slots_planned, "count") + "</span> (breaks and housekeeping excluded).</p>";

    // Unfilled and tentative slots table
    var unfilledRows = (data.agenda || []).filter(function (a) {
      return a.Status === "Unfilled" || a.Status === "Tentative";
    });
    document.getElementById("agenda-table").innerHTML = unfilledRows.length
      ? "<table><thead><tr><th>Slot</th><th>Day</th><th>Time</th><th>Track</th><th>Title</th><th>Status</th></tr></thead><tbody>" +
        unfilledRows.map(function (a) {
          return "<tr>" +
            "<td>" + tagChip(a["Slot ID"]) + "</td>" +
            '<td class="cell-muted">' + escapeHtml(shortDayLabel(a["Day label"])) + "</td>" +
            '<td class="cell-mono">' + escapeHtml(a.Start) + "–" + escapeHtml(a.End) + "</td>" +
            "<td>" + tagChip(a.Track) + "</td>" +
            "<td>" + escapeHtml(a["Session title"]) + "</td>" +
            "<td>" + statusCell(a.Status) + "</td>" +
            "</tr>";
        }).join("") + "</tbody></table>"
      : '<p class="empty-state">All planned agenda slots are filled.</p>';

    // Timeline overdue / due in next 30 days
    var now = today();
    var overdue = (data.timeline || []).filter(function (t) {
      var due = parseDate(t["Due date"]);
      return t.Status !== "Complete" && due && due < now;
    });
    var upcoming = (data.timeline || []).filter(function (t) {
      var due = parseDate(t["Due date"]);
      if (t.Status === "Complete" || !due) return false;
      var d = daysBetween(now, due);
      return d >= 0 && d <= 30;
    });

    function milestoneTable(rows, markOverdue) {
      if (!rows.length) return '<p class="empty-state">None right now.</p>';
      return "<table><thead><tr><th>ID</th><th>Milestone</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead><tbody>" +
        rows.map(function (t) {
          var statusText = markOverdue ? (t.Status ? t.Status + " · Overdue" : "Overdue") : t.Status;
          return "<tr>" +
            "<td>" + tagChip(t["Milestone ID"]) + "</td>" +
            "<td>" + escapeHtml(t.Milestone) + "</td>" +
            '<td class="cell-muted">' + escapeHtml(t.Owner) + "</td>" +
            '<td class="cell-mono">' + escapeHtml(t["Due date"]) + "</td>" +
            "<td>" + statusCell(statusText) + "</td>" +
            "</tr>";
        }).join("") + "</tbody></table>";
    }
    document.getElementById("overdue-milestones").innerHTML = milestoneTable(overdue, true);
    document.getElementById("upcoming-milestones").innerHTML = milestoneTable(upcoming, false);

    // Cumulative trend vs target. Headline KPIs already show registered / last 7 days.
    document.getElementById("admin-reg-chart").innerHTML = trendChart(
      data.registrations,
      k.catalog.registrations_target
    );
    document.getElementById("admin-reg-caption").textContent =
      "Computed from Registrations!A3:H5000 (non-personal columns only).";

    var ticketCounts = {};
    (data.registrations || []).forEach(function (r) {
      if (r.Status !== "Registered") return;
      var tt = r["Ticket type"] || "Other";
      ticketCounts[tt] = (ticketCounts[tt] || 0) + 1;
    });
    var ticketRows = Object.keys(ticketCounts).map(function (tt) {
      return { label: tt, value: ticketCounts[tt] };
    }).sort(function (a, b) { return b.value - a.value; });
    if (ticketRows.length) {
      ticketRows[0].primary = true;
      document.getElementById("admin-reg-breakdown").innerHTML =
        barList(ticketRows, ticketRows[0].value) +
        '<p class="card-note">Computed from <code>Registrations!A3:H5000</code> (non-personal columns only).</p>';
    } else {
      document.getElementById("admin-reg-breakdown").innerHTML =
        '<p class="empty-state">No registered tickets yet.</p>';
    }

    // Sponsors pipeline (Committed counts Amount committed only)
    var stages = ["Prospect", "Conversation", "Proposal", "Committed", "Declined"];
    var stageRows = stages.map(function (st) {
      var matching = (data.sponsors || []).filter(function (s) { return s["Pipeline stage"] === st; });
      var amt = st === "Committed"
        ? matching.reduce(function (s, r) { return s + toNumber(r["Amount committed"]); }, 0)
        : 0;
      return {
        label: st,
        value: matching.length,
        display: matching.length + (st === "Committed" ? " · " + formatValue(amt, "currency") : ""),
        primary: st === "Committed"
      };
    });
    var sponsorMax = Math.max.apply(null, stageRows.map(function (s) { return s.value; }).concat([1]));
    document.getElementById("sponsor-bars").innerHTML = barList(stageRows, sponsorMax) +
      '<p class="card-note">Committed <span class="tabular">' +
      formatValue(k.catalog.sponsors_committed_amount, "currency") + "</span> of " +
      '<span class="tabular">' + formatValue(k.catalog.sponsors_target, "currency") + "</span> (" +
      formatValue(k.catalog.sponsors_vs_target, "ratio") + ").</p>";

    // Budget
    var budgetRows = (data.budget || []).map(function (r) {
      return {
        label: r.Category || r["Line ID"] || "Line",
        value: toNumber(r.Budgeted),
        display: formatValue(toNumber(r.Budgeted), "currency")
      };
    });
    var budgetMax = Math.max.apply(null, budgetRows.map(function (r) { return r.value; }).concat([1]));
    document.getElementById("budget-bars").innerHTML = (budgetRows.length
      ? budgetBars(budgetRows, budgetMax)
      : budgetBars([
          { label: "Spent", value: k.catalog.budget_spent, display: formatValue(k.catalog.budget_spent, "currency"), primary: true },
          { label: "Remaining", value: k.catalog.budget_remaining, display: formatValue(k.catalog.budget_remaining, "currency") }
        ], k.catalog.budget_budgeted || 1)) +
      '<p class="card-note">Total budgeted <span class="tabular">' +
      formatValue(k.catalog.budget_budgeted, "currency") +
      '</span> · spent <span class="tabular">' +
      formatValue(k.catalog.budget_spent, "currency") + "</span>.</p>";

    // Open tasks table
    var openTasks = (data.tasks || []).filter(function (t) { return t.Status && t.Status !== "Done"; });
    document.getElementById("tasks-table").innerHTML = openTasks.length
      ? "<table><thead><tr><th>ID</th><th>Task</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead><tbody>" +
        openTasks.map(function (t) {
          var due = parseDate(t["Due date"]);
          var isOverdue = t.Status !== "Done" && (due ? due < now : truthy(t.Overdue));
          var taskStatus = isOverdue ? (t.Status + " · Overdue") : t.Status;
          return "<tr>" +
            "<td>" + tagChip(t["Task ID"]) + "</td>" +
            "<td>" + escapeHtml(t.Task) + "</td>" +
            '<td class="cell-muted">' + escapeHtml(t.Owner) + "</td>" +
            '<td class="cell-mono">' + escapeHtml(t["Due date"]) + "</td>" +
            "<td>" + statusCell(taskStatus) + "</td>" +
            "</tr>";
        }).join("") + "</tbody></table>"
      : '<p class="empty-state">No open tasks.</p>';

    // Open risks table
    var openRisks = (data.risks || []).filter(function (r) {
      return r.Status === "Open" || r.Status === "Mitigating";
    });
    document.getElementById("risks-table").innerHTML = openRisks.length
      ? "<table><thead><tr><th>ID</th><th>Risk</th><th>Likelihood / impact</th><th>Owner</th><th>Status</th></tr></thead><tbody>" +
        openRisks.map(function (r) {
          return "<tr>" +
            "<td>" + tagChip(r["Risk ID"]) + "</td>" +
            "<td>" + escapeHtml(r.Risk) + "</td>" +
            "<td>" + tagChip(r.Likelihood + " / " + r.Impact) + "</td>" +
            '<td class="cell-muted">' + escapeHtml(r.Owner) + "</td>" +
            "<td>" + statusCell(r.Status) + "</td>" +
            "</tr>";
        }).join("") + "</tbody></table>"
      : '<p class="empty-state">No open or mitigating risks.</p>';

    // Post-event
    var simulated = !/^no$/i.test(String(settings["Post-event data is simulated"] || "Yes").trim());
    document.getElementById("post-event").innerHTML =
      (simulated ? '<div class="post-event-banner"><span class="status-dot is-warn" aria-hidden="true"></span>' + tagChip("Simulated") + '<span class="meta">Example post-event figures: ignore until the summit has happened</span></div>' : "") +
      '<div class="stat-strip">' +
      '<div class="stat-strip-item"><span class="meta">Attendance</span><span class="stat-strip-value">' + escapeHtml(formatValue(k.catalog.attendance_total, "count")) + "</span></div>" +
      '<div class="stat-strip-item"><span class="meta">No-show rate</span><span class="stat-strip-value">' + escapeHtml(formatValue(k.catalog.no_show_rate, "ratio")) + "</span></div>" +
      '<div class="stat-strip-item"><span class="meta">Feedback score</span><span class="stat-strip-value">' + escapeHtml(formatValue(k.catalog.feedback_score, "score")) + "</span></div>" +
      '<div class="stat-strip-item"><span class="meta">Recording views</span><span class="stat-strip-value">' + escapeHtml(formatValue(k.catalog.recording_views, "count")) + "</span></div>" +
      "</div>";
  }

  /* -----------------------------------------------------------------------
     Google Identity Services OAuth + Google Sheets API v4 values:batchGet
     ----------------------------------------------------------------------- */

  function getGoogleAuthConfig() {
    var cfg = (window.SUMMIT_DASHBOARD_CONFIG && window.SUMMIT_DASHBOARD_CONFIG.googleAuth) || {};
    return {
      clientId: cfg.clientId ? String(cfg.clientId).trim() : "",
      spreadsheetId: cfg.spreadsheetId ? String(cfg.spreadsheetId).trim() : ""
    };
  }

  function isGoogleAuthConfigured() {
    var g = getGoogleAuthConfig();
    return Boolean(g.clientId && g.spreadsheetId);
  }

  function setAuthError(msg) {
    var el = document.getElementById("admin-auth-error");
    if (!el) return;
    if (!msg) {
      el.hidden = true;
      el.textContent = "";
    } else {
      el.hidden = false;
      el.textContent = msg;
    }
  }

  function setRefreshError(msg) {
    var el = document.getElementById("admin-refresh-error");
    if (!el) return;
    if (!msg) {
      el.hidden = true;
      el.textContent = "";
    } else {
      el.hidden = false;
      el.textContent = msg;
    }
  }

  function reportAdminError(msg) {
    if (state.adminData && state.adminSource === "sheets") {
      setAuthError("");
      setRefreshError(msg);
    } else {
      setRefreshError("");
      setAuthError(msg);
    }
  }

  function setSignInBusy(busy) {
    state.signingIn = busy;
    var btn = document.getElementById("btn-google-signin");
    if (btn) {
      btn.disabled = busy;
      btn.innerHTML = lucideSvg("log-in") + (busy ? "Connecting to Google Sheet…" : "Sign in with Google");
    }
  }

  function setRefreshBusy(busy) {
    var btn = document.getElementById("btn-admin-refresh");
    if (btn) {
      btn.disabled = busy;
      btn.textContent = busy ? "Refreshing…" : "Refresh";
    }
  }

  function clearAdminDashboardDom() {
    var containerIds = [
      "admin-status-text",
      "admin-status-actions",
      "admin-kpis",
      "admin-pipeline-kpis",
      "admin-source-note",
      "speaker-pipeline",
      "agenda-bars",
      "agenda-table",
      "overdue-milestones",
      "upcoming-milestones",
      "admin-reg-chart",
      "admin-reg-breakdown",
      "sponsor-bars",
      "budget-bars",
      "tasks-table",
      "risks-table",
      "post-event"
    ];
    containerIds.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = "";
    });
    var textResets = {
      "admin-event-sub": "",
      "admin-event-date": "Loading…",
      "admin-event-location": "",
      "admin-event-tz": "",
      "admin-days-to-event": "—",
      "admin-date-caption": "days to event",
      "admin-reg-caption": ""
    };
    Object.keys(textResets).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = textResets[id];
    });
  }

  function handleGoogleSignIn() {
    var g = getGoogleAuthConfig();
    if (!g.clientId || !g.spreadsheetId) {
      setSignInBusy(false);
      setRefreshBusy(false);
      reportAdminError("Missing googleAuth.clientId or spreadsheetId in web-app/config.js.");
      return;
    }
    if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
      setSignInBusy(false);
      setRefreshBusy(false);
      reportAdminError("Google Sign-In library has not loaded yet. Check your network or ad blocker and try again.");
      return;
    }

    setAuthError("");
    setRefreshError("");
    setSignInBusy(true);
    if (state.adminData && state.adminSource === "sheets") {
      setRefreshBusy(true);
    }

    try {
      if (!state.tokenClient || state.tokenClientId !== g.clientId) {
        state.tokenClientId = g.clientId;
        state.tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: g.clientId,
          scope: SHEETS_READONLY_SCOPE,
          callback: function (resp) {
            if (!resp || resp.error) {
              setSignInBusy(false);
              setRefreshBusy(false);
              var errText = resp ? (resp.error_description || resp.error) : "empty token response";
              reportAdminError("Google sign-in failed: " + errText + ".");
              return;
            }
            var oauth2 = window.google && window.google.accounts && window.google.accounts.oauth2;
            if (oauth2 && typeof oauth2.hasGrantedAllScopes === "function" &&
                !oauth2.hasGrantedAllScopes(resp, SHEETS_READONLY_SCOPE)) {
              state.accessToken = null;
              state.tokenExpiresAt = 0;
              setSignInBusy(false);
              setRefreshBusy(false);
              reportAdminError(
                'Google Sheets read-only permission was not granted. Sign in again and tick the "View your Google Spreadsheets" checkbox.'
              );
              return;
            }
            state.accessToken = resp.access_token;
            state.tokenExpiresAt = Date.now() + Math.max(0, (Number(resp.expires_in) || 3600) - 60) * 1000;
            fetchPrivateSheet(g.spreadsheetId, state.accessToken);
          },
          error_callback: function (err) {
            setSignInBusy(false);
            setRefreshBusy(false);
            var detail = err && err.type ? err.type : "popup closed";
            reportAdminError("Sign-in cancelled or blocked (" + detail + "). Allow pop-ups for this site and try again.");
          }
        });
      }

      state.tokenClient.requestAccessToken({ prompt: state.accessToken ? "" : "select_account" });
    } catch (err) {
      setSignInBusy(false);
      setRefreshBusy(false);
      reportAdminError("Could not start Google sign-in: " + (err && err.message ? err.message : String(err)) + ".");
    }
  }

  function fetchPrivateSheet(spreadsheetId, token) {
    var rangeParams = SHEETS_BATCH_RANGES.map(function (spec) {
      return "ranges=" + encodeURIComponent(spec.range);
    }).join("&");
    var url = "https://sheets.googleapis.com/v4/spreadsheets/" +
      encodeURIComponent(spreadsheetId) +
      "/values:batchGet?" + rangeParams + "&valueRenderOption=FORMATTED_VALUE";

    fetch(url, {
      headers: {
        Authorization: "Bearer " + token
      }
    }).then(function (res) {
      if (!res.ok) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          var apiMsg = body && body.error && body.error.message ? body.error.message : res.statusText;
          var err = new Error(apiMsg);
          err.status = res.status;
          throw err;
        });
      }
      return res.json();
    }).then(function (payload) {
      var ranges = payload.valueRanges || [];
      var data = {};
      SHEETS_BATCH_RANGES.forEach(function (spec, idx) {
        var values = (ranges[idx] && ranges[idx].values) || [];
        data[spec.key] = cleanSheetRows(spec.key, matrixToObjects(values));
      });
      state.adminData = data;
      state.adminSource = "sheets";
      state.adminLoadedAt = new Date();
      setSignInBusy(false);
      setRefreshBusy(false);
      setAuthError("");
      setRefreshError("");
      updateViewChrome();
      renderAdmin(state.adminData);
    }).catch(function (err) {
      setSignInBusy(false);
      setRefreshBusy(false);
      if (err.status === 401) {
        state.accessToken = null;
        state.tokenExpiresAt = 0;
        state.adminData = null;
        state.adminLoadedAt = null;
        clearAdminDashboardDom();
        reportAdminError("Your Google session expired. Sign in again to reload the Sheet.");
      } else if (err.status === 403) {
        reportAdminError("Access denied (403). Confirm your Google account has access to the Sheet and that the Google Sheets API is enabled in Google Cloud Console.");
      } else if (err.status === 404) {
        reportAdminError("Spreadsheet not found (404). Check googleAuth.spreadsheetId in web-app/config.js.");
      } else if (err.status === 400) {
        reportAdminError("Range error (400): " + err.message + ". Confirm the Sheet tab names match the starter template.");
      } else {
        reportAdminError("Could not load the private Google Sheet: " + err.message);
      }
      updateViewChrome();
    });
  }

  function handleRefreshPrivateSheet() {
    var g = getGoogleAuthConfig();
    if (!g.clientId || !g.spreadsheetId) return;
    setRefreshError("");
    setRefreshBusy(true);
    if (!state.accessToken || Date.now() >= state.tokenExpiresAt) {
      handleGoogleSignIn();
      return;
    }
    fetchPrivateSheet(g.spreadsheetId, state.accessToken);
  }

  function handleSignOut() {
    var tok = state.accessToken;
    state.accessToken = null;
    state.tokenExpiresAt = 0;
    state.adminData = null;
    state.adminLoadedAt = null;
    state.adminSource = "example";
    setSignInBusy(false);
    setAuthError("");
    setRefreshError("");
    clearAdminDashboardDom();
    if (tok && window.google && window.google.accounts && window.google.accounts.oauth2) {
      try {
        window.google.accounts.oauth2.revoke(tok, function () {});
      } catch (_e) {
        // Ignore revoke failures on offline or already-expired tokens.
      }
    }
    updateViewChrome();
  }

  /* -----------------------------------------------------------------------
     View routing (#public / #admin) & topbar / banner chrome
     ----------------------------------------------------------------------- */

  function resolveViewFromHash() {
    var hash = (window.location.hash || "").toLowerCase();
    return hash === "#admin" ? "admin" : "public";
  }

  function getCsvProvenance(keys) {
    var anyLive = false;
    var anyExample = false;
    keys.forEach(function (k) {
      if (state.liveTabs[k]) anyLive = true;
      else anyExample = true;
    });
    return {
      anyLive: anyLive,
      anyExample: anyExample,
      mode: anyLive && anyExample ? "mixed" : (anyLive ? "published" : "example")
    };
  }

  function updateViewChrome() {
    var isAdmin = state.activeView === "admin";
    var navPublic = document.getElementById("nav-public");
    var navAdmin = document.getElementById("nav-admin");
    var viewPublic = document.getElementById("view-public");
    var viewAdmin = document.getElementById("view-admin");
    var authGate = document.getElementById("admin-auth-gate");
    var adminDash = document.getElementById("admin-dashboard");
    var exampleBanner = document.getElementById("example-banner");
    var badge = document.getElementById("topbar-data-badge");
    var adminSourceNote = document.getElementById("admin-source-note");
    var sessionChip = document.getElementById("topbar-session");
    var stickyBar = document.getElementById("public-sticky-bar");
    var topbarTitle = document.getElementById("topbar-title");

    document.body.classList.toggle("is-public-view", !isAdmin);
    document.body.classList.toggle("is-admin-view", isAdmin);
    if (sessionChip) sessionChip.hidden = !isAdmin;
    if (stickyBar) stickyBar.hidden = isAdmin;
    if (topbarTitle) topbarTitle.textContent = isAdmin ? "Admin" : "Summit 2027";

    navPublic.classList.toggle("is-active", !isAdmin);
    navAdmin.classList.toggle("is-active", isAdmin);
    if (isAdmin) {
      navAdmin.setAttribute("aria-current", "page");
      navPublic.removeAttribute("aria-current");
    } else {
      navPublic.setAttribute("aria-current", "page");
      navAdmin.removeAttribute("aria-current");
    }

    viewPublic.hidden = isAdmin;
    viewAdmin.hidden = !isAdmin;

    var authConfigured = isGoogleAuthConfigured();
    var adminAuthed = Boolean(state.adminData && state.adminSource === "sheets");
    var prov = getCsvProvenance(isAdmin ? Object.keys(FALLBACK) : PUBLIC_KEYS);

    if (isAdmin) {
      if (authConfigured && !adminAuthed) {
        authGate.hidden = false;
        adminDash.hidden = true;
      } else {
        authGate.hidden = true;
        adminDash.hidden = false;
        if (!authConfigured && state.publicData) {
          state.adminSource = prov.mode;
          renderAdmin(state.publicData);
        }
      }
    }

    // Determine whether active view is displaying EXAMPLE DATA
    var activeData = (isAdmin && adminAuthed) ? state.adminData : state.publicData;
    var activeSettings = activeData ? settingMap(activeData.config) : {};
    var dataLabel = String(activeSettings["Data label"] || "");
    var isExampleData = true;
    if (isAdmin && adminAuthed) {
      isExampleData = /example/i.test(dataLabel);
    } else if (isAdmin && authConfigured && !adminAuthed) {
      isExampleData = false;
    } else {
      isExampleData = prov.anyExample || /example/i.test(dataLabel);
    }

    if (!isAdmin) {
      exampleBanner.hidden = prov.mode !== "example";
    } else {
      exampleBanner.hidden = true;
    }

    badge.className = "tag";
    if (isAdmin && adminAuthed) {
      badge.textContent = isExampleData ? "Private Sheet · EXAMPLE" : "Private Sheet";
    } else if (isAdmin && authConfigured && !adminAuthed) {
      badge.textContent = "Sign-in required";
    } else if (prov.mode === "mixed") {
      badge.textContent = "Published + EXAMPLE";
    } else if (prov.mode === "published") {
      badge.textContent = isExampleData ? "Published CSV · EXAMPLE" : "Published CSV";
    } else {
      badge.textContent = "EXAMPLE DATA";
    }

    var eventTitle = activeSettings["Event name"] || "GRC Engineering Club Summit 2027";
    document.title = eventTitle + " · " + (isAdmin ? "Admin view" : "Public view");

    if (!adminSourceNote) return;
    if (!isAdmin) {
      adminSourceNote.innerHTML = "";
      return;
    }
    if (adminAuthed) {
      adminSourceNote.innerHTML =
        "Admin view loaded from your private Google Sheet via <code>values:batchGet</code> " +
        "(<code>Registrations!A3:H5000</code> only: Attendee name and Email are never downloaded). " +
        "Publishing a Google Sheet to the web makes it public — only publish non-sensitive aggregates.";
    } else if (authConfigured) {
      adminSourceNote.innerHTML =
        "Admin view is gated by Google Sign-In. Sign in with an account shared on the summit Google Sheet.";
    } else if (prov.mode === "example") {
      adminSourceNote.innerHTML =
        "Showing bundled EXAMPLE DATA from <code>web-app/data/</code>. " +
        "Configure <code>googleAuth</code> in <code>web-app/config.js</code> for private Admin sign-in, " +
        "or non-sensitive aggregate <code>csvUrls</code> for Public view, and set <code>registerUrl</code> for the attendee Register button. Sources: " +
        escapeHtml(state.publicSources.join(", ")) + ".";
    } else if (prov.mode === "mixed") {
      adminSourceNote.innerHTML =
        "Showing a mix of published-to-web CSV URLs and bundled EXAMPLE DATA from <code>web-app/data/</code>. " +
        "Recheck that published tabs contain no personal data. Sources: " +
        escapeHtml(state.publicSources.join(", ")) + ".";
    } else {
      adminSourceNote.innerHTML =
        "Loaded all active tabs from published-to-web URLs in <code>config.js</code>. " +
        "Recheck that those tabs contain no personal data. Sources: " +
        escapeHtml(state.publicSources.join(", ")) + ".";
    }
  }

  /* -----------------------------------------------------------------------
     CSV bootstrap for Public view (and Admin EXAMPLE DATA fallback)
     ----------------------------------------------------------------------- */

  function loadCsv(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("Could not load " + url + " (" + res.status + ")");
      return res.text();
    }).then(parseCsv);
  }

  function resolveUrl(key) {
    var cfg = (window.SUMMIT_DASHBOARD_CONFIG && window.SUMMIT_DASHBOARD_CONFIG.csvUrls) || {};
    var live = cfg[key] && String(cfg[key]).trim();
    return { url: live || FALLBACK[key], live: Boolean(live) };
  }

  function wireEvents() {
    window.addEventListener("hashchange", function () {
      state.activeView = resolveViewFromHash();
      updateViewChrome();
      window.scrollTo(0, 0);
    });

    document.getElementById("programme-filters").addEventListener("click", function (ev) {
      var btn = ev.target.closest("button[data-day]");
      if (!btn || !state.publicData) return;
      state.dayChosen = true;
      state.expandProgramme = false;
      state.selectedDay = btn.getAttribute("data-day") || "all";
      renderPublicProgramme(state.publicData.agenda, state.publicData.speakers);
    });

    document.getElementById("view-public").addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-show-all]");
      if (!btn || !state.publicData) return;
      var which = btn.getAttribute("data-show-all");
      if (which === "programme") state.expandProgramme = true;
      if (which === "speakers") state.expandSpeakers = true;
      if (which === "sponsors") state.expandSponsors = true;
      renderPublic(state.publicData);
    });

    document.getElementById("btn-google-signin").addEventListener("click", handleGoogleSignIn);
  }

  function syncFolds() {
    var mobile = isMobile();
    var publicFolds = document.querySelectorAll("#view-public details.fold");
    var adminFolds = document.querySelectorAll("#admin-dashboard details.fold");
    if (!mobile) {
      document.querySelectorAll("details.fold").forEach(function (el) { el.open = true; });
      return;
    }
    publicFolds.forEach(function (el, i) { el.open = i < 2; });
    adminFolds.forEach(function (el, i) { el.open = i < 2; });
  }

  function boot() {
    var keys = Object.keys(FALLBACK);
    var resolvedMap = {};
    var sources = [];
    state.liveTabs = {};
    keys.forEach(function (key) {
      var resolved = resolveUrl(key);
      resolvedMap[key] = resolved;
      state.liveTabs[key] = resolved.live;
      sources.push(key + (resolved.live ? " (published)" : " (example)"));
    });
    state.publicSources = sources;

    state.activeView = resolveViewFromHash();
    wireEvents();
    syncFolds();
    window.matchMedia(MOBILE_MQ).addEventListener("change", function () {
      if (!state.dayChosen) state.selectedDay = "all";
      state.expandProgramme = false;
      syncFolds();
      if (state.publicData) renderPublic(state.publicData);
      updateViewChrome();
    });
    updateViewChrome();

    var loadBanner = document.getElementById("load-error-banner");
    if (loadBanner) {
      loadBanner.hidden = true;
      loadBanner.innerHTML = "";
    }

    Promise.all(keys.map(function (key) {
      return loadCsv(resolvedMap[key].url);
    })).then(function (tables) {
      var data = {};
      keys.forEach(function (key, i) { data[key] = tables[i]; });
      state.publicData = data;
      renderPublic(data);
      updateViewChrome();
    }).catch(function (err) {
      var pubSub = document.getElementById("public-event-sub");
      if (pubSub && pubSub.textContent === "Loading…") {
        pubSub.textContent = "Could not load CSV data";
      }
      var adminSub = document.getElementById("admin-event-sub");
      if (adminSub && adminSub.textContent === "Loading…") {
        adminSub.textContent = "Could not load CSV data";
      }
      if (loadBanner) {
        loadBanner.hidden = false;
        loadBanner.innerHTML =
          '<span class="status-dot is-danger" aria-hidden="true"></span>' +
          '<span class="tag">Load error</span>' +
          "<span>Could not load the data. If you opened this file directly from disk, run a local server from the <code>web-app</code> folder instead: " +
          "<code>python3 -m http.server 8000</code>, then visit <code>http://localhost:8000</code>. (" +
          escapeHtml(err.message) + ")</span>";
      }
      updateViewChrome();
    });
  }

  boot();
})();
