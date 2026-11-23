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
    if (!rows.length) return [];
    var headers = rows[0].map(function (h) { return h.trim(); });
    return rows.slice(1).filter(function (r) {
      return r.some(function (c) { return String(c).trim() !== ""; });
    }).map(function (r) {
      var obj = {};
      headers.forEach(function (h, idx) { obj[h] = r[idx] != null ? r[idx] : ""; });
      return obj;
    });
  }

  function truthy(v) {
    var s = String(v).trim().toLowerCase();
    return s === "true" || s === "yes" || s === "1";
  }

  function toNumber(v) {
    if (v == null || v === "") return 0;
    var n = Number(String(v).replace(/[$,]/g, ""));
    return isNaN(n) ? 0 : n;
  }

  function parseDate(v) {
    if (!v) return null;
    var d = new Date(v + (String(v).length <= 10 ? "T00:00:00" : ""));
    return isNaN(d.getTime()) ? null : d;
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
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function settingMap(configRows) {
    var map = {};
    configRows.forEach(function (r) {
      map[r.Setting] = r.Value;
    });
    return map;
  }

  function computeKpis(data, settings) {
    var eventDate = parseDate(settings["Event date (placeholder)"]);
    var now = today();
    var regTarget = toNumber(settings["Registration target"]);
    var speakerTarget = toNumber(settings["Confirmed speakers target"]);
    var sponsorTarget = toNumber(settings["Sponsor revenue target"]);
    var plannedSlots = toNumber(settings["Planned agenda slots"]);

    function count(rows, pred) {
      return rows.filter(pred).length;
    }

    var speakers = data.speakers;
    var confirmed = count(speakers, function (s) { return s.Status === "Confirmed"; });
    var accepted = count(speakers, function (s) { return s.Status === "Accepted"; });
    var outstanding = function (field) {
      return count(speakers, function (s) {
        return (s.Status === "Confirmed" || s.Status === "Accepted") && s[field] === "No";
      });
    };

    var filled = count(data.agenda, function (a) {
      return a.Status === "Filled" && a["Session type"] !== "Housekeeping" && a["Session type"] !== "Break";
    });
    var registered = count(data.registrations, function (r) { return r.Status === "Registered"; });
    var weekAgo = new Date(now.getTime() - 7 * 86400000);
    var last7 = count(data.registrations, function (r) {
      var d = parseDate(r["Registered date"]);
      return r.Status === "Registered" && d && d >= weekAgo;
    });
    var committedAmt = data.sponsors.filter(function (s) {
      return s["Pipeline stage"] === "Committed";
    }).reduce(function (sum, s) { return sum + toNumber(s["Amount committed"]); }, 0);
    var budgeted = data.budget.reduce(function (s, r) { return s + toNumber(r.Budgeted); }, 0);
    var spent = data.budget.reduce(function (s, r) { return s + toNumber(r.Spent); }, 0);
    var overall = data.postEvent.filter(function (r) { return r.ID === "PE-00"; })[0];
    var sessions = data.postEvent.filter(function (r) { return r.ID !== "PE-00"; });
    var recViews = sessions.reduce(function (s, r) { return s + toNumber(r["Recording views"]); }, 0);

    var catalog = {
      days_to_event: eventDate ? daysBetween(now, eventDate) : "",
      milestones_total: data.timeline.length,
      milestones_complete: count(data.timeline, function (t) { return t.Status === "Complete"; }),
      milestones_overdue: count(data.timeline, function (t) {
        var due = parseDate(t["Due date"]);
        return t.Status !== "Complete" && due && due < now;
      }),
      milestones_due_14d: count(data.timeline, function (t) {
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
      agenda_slots_tentative: count(data.agenda, function (a) { return a.Status === "Tentative"; }),
      agenda_slots_unfilled: count(data.agenda, function (a) { return a.Status === "Unfilled"; }),
      registrations_total: registered,
      registrations_target: regTarget,
      registrations_vs_target: regTarget ? registered / regTarget : "",
      registrations_last_7d: last7,
      registrations_cancelled: count(data.registrations, function (r) { return r.Status === "Cancelled"; }),
      sponsors_committed_count: count(data.sponsors, function (s) { return s["Pipeline stage"] === "Committed"; }),
      sponsors_committed_amount: committedAmt,
      sponsors_target: sponsorTarget,
      sponsors_vs_target: sponsorTarget ? committedAmt / sponsorTarget : "",
      budget_budgeted: budgeted,
      budget_spent: spent,
      budget_remaining: budgeted - spent,
      budget_spent_vs_budget: budgeted ? spent / budgeted : "",
      tasks_open: count(data.tasks, function (t) { return t.Status && t.Status !== "Done"; }),
      tasks_overdue: count(data.tasks, function (t) {
        var due = parseDate(t["Due date"]);
        return t.Status !== "Done" && due && due < now;
      }),
      risks_open: count(data.risks, function (r) { return r.Status === "Open" || r.Status === "Mitigating"; }),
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
      milestones_due_14d: "Milestones due in the next 14 days",
      speakers_in_pipeline: "Speakers in the pipeline",
      speakers_proposed: "Proposals received (Proposed)",
      speakers_under_review: "Under review",
      speakers_accepted: "Accepted (awaiting confirm)",
      speakers_confirmed: "Confirmed speakers",
      speakers_confirmed_vs_target: "Confirmed speakers vs target",
      bios_outstanding: "Bios still outstanding",
      headshots_outstanding: "Headshots still outstanding",
      slides_outstanding: "Slides still outstanding",
      agenda_slots_planned: "Planned agenda slots",
      agenda_slots_filled: "Agenda slots filled",
      agenda_slots_tentative: "Agenda slots tentative",
      agenda_slots_unfilled: "Agenda slots unfilled",
      registrations_total: "Registrations received",
      registrations_target: "Registration target",
      registrations_vs_target: "Registrations vs target",
      registrations_last_7d: "Registrations in the last 7 days",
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

    return { catalog: catalog, labels: labels, units: units, eventDate: eventDate };
  }

  function formatValue(value, unit) {
    if (value === "" || value == null) return "—";
    if (unit === "ratio") return (Number(value) * 100).toFixed(1) + "%";
    if (unit === "currency") return "$" + Number(value).toLocaleString("en-US", { maximumFractionDigits: 0 });
    if (unit === "score") return Number(value).toFixed(1);
    if (typeof value === "number") return value.toLocaleString("en-US");
    return String(value);
  }

  function kpiClass(id, value) {
    if (id === "milestones_overdue" || id === "tasks_overdue" || id === "agenda_slots_unfilled") {
      return Number(value) > 0 ? "danger" : "ok";
    }
    return "";
  }

  function barList(items, max, colorClass) {
    return items.map(function (it) {
      var pct = max ? Math.max(2, Math.round((it.value / max) * 100)) : 0;
      return '<div class="bar-row"><div>' + escapeHtml(it.label) + '</div>' +
        '<div class="bar-track"><div class="bar-fill ' + (it.color || colorClass || "") + '" style="width:' + pct + '%"></div></div>' +
        '<div>' + escapeHtml(String(it.display != null ? it.display : it.value)) + "</div></div>";
    }).join("");
  }

  function tagFor(status) {
    var s = String(status);
    var cls = "";
    if (/overdue|unfilled|blocked/i.test(s)) cls = "overdue";
    else if (/complete|filled|committed|done|closed/i.test(s)) cls = "complete";
    else if (/tentative|progress|open|mitigat|accepted/i.test(s)) cls = "tentative";
    return '<span class="tag ' + cls + '">' + escapeHtml(s) + "</span>";
  }

  function trendChart(registrations) {
    var counts = {};
    registrations.forEach(function (r) {
      if (r.Status !== "Registered") return;
      var key = r["Registered date"];
      if (!key) return;
      counts[key] = (counts[key] || 0) + 1;
    });
    var keys = Object.keys(counts).sort();
    if (!keys.length) return "<p>No registration dates to chart.</p>";
    // Weekly buckets for a readable sparkline
    var weeks = [];
    var weekMap = {};
    keys.forEach(function (k) {
      var d = parseDate(k);
      if (!d) return;
      var start = new Date(d);
      start.setDate(d.getDate() - d.getDay()); // Sunday start
      var wk = start.toISOString().slice(0, 10);
      if (!weekMap[wk]) {
        weekMap[wk] = { label: wk, value: 0 };
        weeks.push(weekMap[wk]);
      }
      weekMap[wk].value += counts[k];
    });
    weeks.sort(function (a, b) { return a.label < b.label ? -1 : 1; });
    var max = weeks.reduce(function (m, w) { return Math.max(m, w.value); }, 1);
    var w = 520;
    var h = 140;
    var pad = 20;
    var gap = (w - pad * 2) / Math.max(weeks.length, 1);
    var points = weeks.map(function (wk, i) {
      var x = pad + gap * i + gap / 2;
      var y = h - pad - (wk.value / max) * (h - pad * 2);
      return { x: x, y: y, v: wk.value, l: wk.label };
    });
    var d = points.map(function (p, i) { return (i ? "L" : "M") + p.x + " " + p.y; }).join(" ");
    var circles = points.map(function (p) {
      return '<circle cx="' + p.x + '" cy="' + p.y + '" r="3" fill="#2a6f7f"><title>' +
        escapeHtml(p.l) + ": " + p.v + "</title></circle>";
    }).join("");
    var labels = points.filter(function (_p, i) { return i === 0 || i === points.length - 1; }).map(function (p) {
      return '<text x="' + p.x + '" y="' + (h - 4) + '" text-anchor="middle">' + escapeHtml(p.l.slice(5)) + "</text>";
    }).join("");
    return '<svg class="chart" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="Registrations by week">' +
      '<polyline fill="none" stroke="#2a6f7f" stroke-width="2" points="' +
      points.map(function (p) { return p.x + "," + p.y; }).join(" ") + '"></polyline>' +
      circles + labels + "</svg>";
  }

  function render(data, usedFallback, sources) {
    var settings = settingMap(data.config);
    var k = computeKpis(data, settings);
    var name = settings["Event name"] || "Summit dashboard";
    var month = settings["Event month"] || "";
    var tz = settings["Time zone"] || "";
    var placeholder = settings["Event date (placeholder)"] || "";

    document.getElementById("event-name").textContent = name;
    document.getElementById("event-sub").textContent =
      month + (placeholder ? "  ·  placeholder date " + placeholder : "") + (tz ? "  ·  " + tz : "");
    document.getElementById("days-to-event").textContent = k.catalog.days_to_event === "" ? "—" : k.catalog.days_to_event;
    document.title = name + " — dashboard";

    var headlineIds = [
      settings["Headline KPI 1"],
      settings["Headline KPI 2"],
      settings["Headline KPI 3"],
      settings["Headline KPI 4"],
      settings["Headline KPI 5"]
    ].filter(function (id) { return id && String(id).trim(); });

    var kpiRoot = document.getElementById("kpis");
    kpiRoot.innerHTML = headlineIds.map(function (id) {
      var label = k.labels[id] || id;
      var unit = k.units[id] || "count";
      var value = k.catalog[id];
      var cls = kpiClass(id, value);
      return '<article class="kpi ' + cls + '"><div class="label">' + escapeHtml(label) +
        '</div><div class="value">' + escapeHtml(formatValue(value, unit)) +
        '</div><div class="hint"><code>' + escapeHtml(id) + "</code></div></article>";
    }).join("");

    // Speakers pipeline
    var pipe = [
      { label: "Proposed", value: k.catalog.speakers_proposed },
      { label: "Under review", value: k.catalog.speakers_under_review },
      { label: "Accepted", value: k.catalog.speakers_accepted },
      { label: "Confirmed", value: k.catalog.speakers_confirmed, color: "navy" }
    ];
    var pipeMax = Math.max.apply(null, pipe.map(function (p) { return p.value; }).concat([1]));
    document.getElementById("speaker-pipeline").innerHTML = barList(pipe, pipeMax, "") +
      '<p class="hint" style="color:var(--muted);font-size:0.85rem;margin:10px 0 0">Outstanding for accepted or confirmed: ' +
      k.catalog.bios_outstanding + " bios, " + k.catalog.headshots_outstanding + " headshots, " +
      k.catalog.slides_outstanding + " decks.</p>";

    // Agenda
    document.getElementById("agenda-bars").innerHTML = barList([
      { label: "Filled", value: k.catalog.agenda_slots_filled, color: "navy" },
      { label: "Tentative", value: k.catalog.agenda_slots_tentative, color: "gold" },
      { label: "Unfilled", value: k.catalog.agenda_slots_unfilled, color: "danger" }
    ], k.catalog.agenda_slots_planned || 16, "");

    var unfilledRows = data.agenda.filter(function (a) { return a.Status === "Unfilled" || a.Status === "Tentative"; });
    document.getElementById("agenda-table").innerHTML = "<table><thead><tr><th>Day</th><th>Time</th><th>Track</th><th>Title</th><th>Status</th></tr></thead><tbody>" +
      unfilledRows.map(function (a) {
        return "<tr><td>" + escapeHtml(a["Day label"]) + "</td><td>" + escapeHtml(a.Start) +
          "–" + escapeHtml(a.End) + "</td><td>" + escapeHtml(a.Track) + "</td><td>" +
          escapeHtml(a["Session title"]) + "</td><td>" + tagFor(a.Status) + "</td></tr>";
      }).join("") + "</tbody></table>";

    // Timeline overdue / upcoming
    var now = today();
    var overdue = data.timeline.filter(function (t) {
      var due = parseDate(t["Due date"]);
      return t.Status !== "Complete" && due && due < now;
    });
    var upcoming = data.timeline.filter(function (t) {
      var due = parseDate(t["Due date"]);
      if (t.Status === "Complete" || !due) return false;
      var d = daysBetween(now, due);
      return d >= 0 && d <= 30;
    });
    function milestoneTable(rows) {
      if (!rows.length) return "<p>None right now.</p>";
      return "<table><thead><tr><th>Milestone</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead><tbody>" +
        rows.map(function (t) {
          return "<tr><td>" + escapeHtml(t.Milestone) + "</td><td>" + escapeHtml(t.Owner) +
            "</td><td>" + escapeHtml(t["Due date"]) + "</td><td>" + tagFor(t.Status) + "</td></tr>";
        }).join("") + "</tbody></table>";
    }
    document.getElementById("overdue-milestones").innerHTML = milestoneTable(overdue);
    document.getElementById("upcoming-milestones").innerHTML = milestoneTable(upcoming);

    document.getElementById("reg-chart").innerHTML = trendChart(data.registrations);
    document.getElementById("reg-caption").textContent =
      k.catalog.registrations_total + " registered of " + k.catalog.registrations_target +
      " target (" + formatValue(k.catalog.registrations_vs_target, "ratio") + "). " +
      k.catalog.registrations_last_7d + " in the last 7 days, " + k.catalog.registrations_cancelled + " cancelled.";

    var stages = ["Prospect", "Conversation", "Proposal", "Committed", "Declined"];
    var stageRows = stages.map(function (st) {
      var n = data.sponsors.filter(function (s) { return s["Pipeline stage"] === st; }).length;
      var amt = data.sponsors.filter(function (s) { return s["Pipeline stage"] === st; })
        .reduce(function (s, r) { return s + toNumber(r["Amount committed"] || r["Amount asked"]); }, 0);
      return { label: st, value: n, display: n + (st === "Committed" ? " · " + formatValue(amt, "currency") : ""), color: st === "Committed" ? "navy" : "" };
    });
    document.getElementById("sponsor-bars").innerHTML = barList(stageRows, Math.max.apply(null, stageRows.map(function (s) { return s.value; }).concat([1])), "") +
      '<p style="color:var(--muted);font-size:0.85rem;margin:10px 0 0">Committed ' +
      formatValue(k.catalog.sponsors_committed_amount, "currency") + " of " +
      formatValue(k.catalog.sponsors_target, "currency") + " (" + formatValue(k.catalog.sponsors_vs_target, "ratio") + ").</p>";

    document.getElementById("budget-bars").innerHTML = barList([
      { label: "Spent", value: k.catalog.budget_spent, display: formatValue(k.catalog.budget_spent, "currency"), color: "gold" },
      { label: "Remaining", value: k.catalog.budget_remaining, display: formatValue(k.catalog.budget_remaining, "currency"), color: "navy" }
    ], k.catalog.budget_budgeted, "");

    var openTasks = data.tasks.filter(function (t) { return t.Status && t.Status !== "Done"; });
    document.getElementById("tasks-table").innerHTML = "<table><thead><tr><th>Task</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead><tbody>" +
      openTasks.map(function (t) {
        var overdue = truthy(t.Overdue) || (t.Status !== "Done" && parseDate(t["Due date"]) && parseDate(t["Due date"]) < now);
        return "<tr><td>" + escapeHtml(t.Task) + "</td><td>" + escapeHtml(t.Owner) +
          "</td><td>" + escapeHtml(t["Due date"]) + (overdue ? " " + tagFor("Overdue") : "") +
          "</td><td>" + tagFor(t.Status) + "</td></tr>";
      }).join("") + "</tbody></table>";

    var openRisks = data.risks.filter(function (r) { return r.Status === "Open" || r.Status === "Mitigating"; });
    document.getElementById("risks-table").innerHTML = "<table><thead><tr><th>Risk</th><th>L / I</th><th>Owner</th><th>Status</th></tr></thead><tbody>" +
      openRisks.map(function (r) {
        return "<tr><td>" + escapeHtml(r.Risk) + "</td><td>" + escapeHtml(r.Likelihood) + " / " +
          escapeHtml(r.Impact) + "</td><td>" + escapeHtml(r.Owner) + "</td><td>" + tagFor(r.Status) + "</td></tr>";
      }).join("") + "</tbody></table>";

    var simulated = String(settings["Post-event data is simulated"] || "Yes") === "Yes";
    document.getElementById("post-event").innerHTML =
      (simulated ? "<p style='color:var(--warn)'>Simulated example figures — ignore these until the summit has happened.</p>" : "") +
      "<p>Attendance " + formatValue(k.catalog.attendance_total, "count") +
      " · no-show " + formatValue(k.catalog.no_show_rate, "ratio") +
      " · feedback " + formatValue(k.catalog.feedback_score, "score") +
      " · recording views " + formatValue(k.catalog.recording_views, "count") + ".</p>";

    var sourceNote = usedFallback
      ? "Showing bundled EXAMPLE DATA from <code>web-app/data/</code>. Add published-to-web CSV URLs in <code>config.js</code> only for non-sensitive tabs."
      : "Loaded at least one tab from a published-to-web URL in <code>config.js</code>. Recheck that those tabs contain no personal data.";
    document.getElementById("source-note").innerHTML = sourceNote + " Sources: " + escapeHtml(sources.join(", ")) + ".";
  }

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

  function boot() {
    var keys = Object.keys(FALLBACK);
    var usedFallback = true;
    var sources = [];
    Promise.all(keys.map(function (key) {
      var resolved = resolveUrl(key);
      if (resolved.live) usedFallback = false;
      sources.push(key + (resolved.live ? " (published)" : " (example)"));
      return loadCsv(resolved.url);
    })).then(function (tables) {
      var data = {};
      keys.forEach(function (key, i) { data[key] = tables[i]; });
      render(data, usedFallback, sources);
    }).catch(function (err) {
      document.getElementById("kpis").innerHTML =
        '<p class="privacy">Could not load the data. If you opened this file directly from disk, ' +
        "run a local server from the <code>web-app</code> folder instead: " +
        "<code>python3 -m http.server 8000</code>, then visit " +
        "<code>http://localhost:8000</code>. (" + escapeHtml(err.message) + ")</p>";
    });
  }

  boot();
})();
