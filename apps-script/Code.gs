/**
 * Summit dashboard — feed stubs.
 *
 * These functions are starting points, not a finished integration. Grace's
 * speaker form and registration tool are still unknown, so the mappings are
 * documented and easy to change.
 *
 * How to install
 * --------------
 * 1. Open the Google Sheet (imported from template/summit-dashboard-template.xlsx).
 * 2. Extensions → Apps Script. Paste this file and WeeklySlackSummary.gs.
 * 3. In Project Settings, add Script Properties — never put secrets in this file:
 *      SLACK_WEBHOOK_URL   (the incoming webhook, used by WeeklySlackSummary.gs)
 *      DRY_RUN             (default "true"; set to "false" only when you are ready)
 *      WEBHOOK_SHARED_SECRET (required; doPost rejects the request if this is
 *                            unset, or if X-Webhook-Secret / JSON "secret" does not match)
 * 4. Bind a Google Form to onFormSubmit (see setupFormTrigger below), or deploy
 *    doPost as a web app when you are ready to receive registration events.
 *
 * Zapier alternative (no Apps Script webhook)
 * -------------------------------------------
 * If you would rather not deploy a web app, a Zap or Make scenario can append
 * a row to the Speakers or Registrations tab whenever a form or ticketing
 * tool fires. Map the same columns as the handlers below. Keep API keys inside
 * Zapier; do not paste them into this repo or the Sheet.
 *
 * Privacy
 * -------
 * Real attendee names and emails are personal data. Do not commit exports of
 * live registration rows to git, and do not "Publish to web" a sheet that
 * contains them.
 */

var SHEETS = {
  config: "Config",
  summary: "Summary",
  timeline: "Timeline",
  speakers: "Speakers",
  agenda: "Agenda",
  registrations: "Registrations",
  sponsors: "Sponsors",
  budgetAndTasks: "Budget and tasks",
  postEvent: "Post-event"
};

/** Column numbers (1-based) on the Speakers tab. Keep in sync with the template. */
var SPEAKER_COL = {
  id: 1,
  status: 2,
  name: 3,
  email: 4,
  organization: 5,
  country: 6,
  timeZone: 7,
  title: 8,
  track: 9,
  bio: 10,
  headshot: 11,
  slides: 12,
  dateSubmitted: 13,
  notes: 14,
  dataLabel: 15
};

/** Column numbers (1-based) on the Registrations tab. */
var REG_COL = {
  id: 1,
  date: 2,
  ticketType: 3,
  status: 4,
  country: 5,
  timeZone: 6,
  source: 7,
  orgType: 8,
  name: 9,
  email: 10,
  dataLabel: 11
};

/**
 * Expected Google Form question titles for a speaker submission.
 * Rename either the form questions or this map so they match.
 */
var FORM_SPEAKER_FIELDS = {
  name: "Full name",
  email: "Email",
  organization: "Organization",
  country: "Country",
  timeZone: "Time zone",
  title: "Session title",
  track: "Track",
  bio: "Bio (paste or confirm you will send it)",
  notes: "Anything else we should know"
};

/**
 * Install an installable trigger so speaker form responses append to Speakers.
 * Run this once from the Apps Script editor, after the form is linked to the Sheet
 * (Form → Responses → Select response destination, or from the Form itself).
 *
 * Google also offers a simple trigger named onFormSubmit. An installable trigger
 * is used here so the function can be renamed later without breaking the binding.
 */
function setupFormTrigger() {
  var ss = SpreadsheetApp.getActive();
  var existing = ScriptApp.getProjectTriggers();
  for (var i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === "handleSpeakerFormSubmit") {
      Logger.log("handleSpeakerFormSubmit trigger already exists; nothing to do.");
      return;
    }
  }
  ScriptApp.newTrigger("handleSpeakerFormSubmit")
    .forSpreadsheet(ss)
    .onFormSubmit()
    .create();
  Logger.log("Created onFormSubmit trigger for handleSpeakerFormSubmit.");
}

/**
 * Called when a Google Form is submitted to this spreadsheet.
 * Maps named questions onto a new Speakers row with status Proposed.
 *
 * @param {Object} e the form-submit event
 */
function handleSpeakerFormSubmit(e) {
  var named = (e && e.namedValues) ? e.namedValues : {};
  var sheet = SpreadsheetApp.getActive().getSheetByName(SHEETS.speakers);
  if (!sheet) {
    throw new Error("Missing tab: " + SHEETS.speakers);
  }

  var id = nextPrefixedId_(sheet, SPEAKER_COL.id, "SP-");
  var submitted = new Date();
  var bioAnswer = firstValue_(named, FORM_SPEAKER_FIELDS.bio);
  var bioReceived = looksLikeBio_(bioAnswer) ? "Yes" : "No";

  var row = new Array(15);
  row[SPEAKER_COL.id - 1] = id;
  row[SPEAKER_COL.status - 1] = "Proposed";
  row[SPEAKER_COL.name - 1] = firstValue_(named, FORM_SPEAKER_FIELDS.name);
  row[SPEAKER_COL.email - 1] = firstValue_(named, FORM_SPEAKER_FIELDS.email);
  row[SPEAKER_COL.organization - 1] = firstValue_(named, FORM_SPEAKER_FIELDS.organization);
  row[SPEAKER_COL.country - 1] = firstValue_(named, FORM_SPEAKER_FIELDS.country);
  row[SPEAKER_COL.timeZone - 1] = firstValue_(named, FORM_SPEAKER_FIELDS.timeZone);
  row[SPEAKER_COL.title - 1] = firstValue_(named, FORM_SPEAKER_FIELDS.title);
  row[SPEAKER_COL.track - 1] = firstValue_(named, FORM_SPEAKER_FIELDS.track);
  row[SPEAKER_COL.bio - 1] = bioReceived;
  row[SPEAKER_COL.headshot - 1] = "No";
  row[SPEAKER_COL.slides - 1] = "No";
  row[SPEAKER_COL.dateSubmitted - 1] = submitted;
  row[SPEAKER_COL.notes - 1] = firstValue_(named, FORM_SPEAKER_FIELDS.notes);
  row[SPEAKER_COL.dataLabel - 1] = "FORM SUBMIT";

  sheet.appendRow(row);
  Logger.log("Appended speaker " + id + " from form submit.");
}

/**
 * HTTP POST webhook for an unknown registration tool (Eventbrite, Luma, Tito, …).
 *
 * Deploy: Deploy → New deployment → Type: Web app.
 * Execute as: you. Who has access: start with "Only myself" and switch only
 * when you understand the implications. Put a shared secret in Script Properties
 * (WEBHOOK_SHARED_SECRET) and send it from the tool or from a Zapier/Make step.
 *
 * Accepted JSON shapes (the first match wins for each field):
 *   name / attendee.name / first_name+last_name / data.attributes.name
 *   email / attendee.email / data.attributes.email
 *   ticket_type / ticket_class / ticket.name / data.attributes.ticket_name
 *   status / data.attributes.status   (default Registered; cancelled/refunded map to Cancelled)
 *   country / attendee.country
 *   time_zone / timeZone / tz
 *   source / utm_source / utm.source / context.utm_source
 *   organization_type / org_type
 *   registered_at / created / created_at (otherwise now)
 *
 * Unmapped payloads are written to the script log so you can extend the map
 * without losing an event.
 *
 * @param {Object} e the Apps Script HTTP event
 * @return {TextOutput} JSON acknowledgement
 */
function doPost(e) {
  try {
    requireSharedSecret_(e);
    var payload = parseJsonBody_(e);
    Logger.log("doPost payload keys: " + Object.keys(flatten_(payload, "")).join(", "));

    var mapped = mapRegistration_(payload);
    var sheet = SpreadsheetApp.getActive().getSheetByName(SHEETS.registrations);
    if (!sheet) {
      throw new Error("Missing tab: " + SHEETS.registrations);
    }

    var id = nextPrefixedId_(sheet, REG_COL.id, "RG-");
    var row = new Array(11);
    row[REG_COL.id - 1] = id;
    row[REG_COL.date - 1] = mapped.date;
    row[REG_COL.ticketType - 1] = mapped.ticketType || "Regular";
    row[REG_COL.status - 1] = mapped.status;
    row[REG_COL.country - 1] = mapped.country || "";
    row[REG_COL.timeZone - 1] = mapped.timeZone || "";
    row[REG_COL.source - 1] = mapped.source || "";
    row[REG_COL.orgType - 1] = mapped.orgType || "";
    row[REG_COL.name - 1] = mapped.name || "";
    row[REG_COL.email - 1] = mapped.email || "";
    row[REG_COL.dataLabel - 1] = "WEBHOOK";
    sheet.appendRow(row);

    return jsonOutput_({ ok: true, id: id });
  } catch (err) {
    Logger.log("doPost error: " + err);
    return jsonOutput_({ ok: false, error: String(err) });
  }
}

/**
 * GET handler so you can check the deployment is alive without posting data.
 * @return {TextOutput}
 */
function doGet() {
  return jsonOutput_({
    ok: true,
    service: "summit-dashboard-registration-stub",
    hint: "POST a JSON registration event to this URL."
  });
}

// ---------------------------------------------------------------------------
// Mapping helpers
// ---------------------------------------------------------------------------

function mapRegistration_(payload) {
  var flat = flatten_(payload, "");
  var name = pick_(flat, ["name", "attendee.name", "data.attributes.name", "full_name", "fullName"]);
  if (!name) {
    var first = pick_(flat, ["first_name", "firstName", "attendee.first_name"]);
    var last = pick_(flat, ["last_name", "lastName", "attendee.last_name"]);
    name = [first, last].filter(Boolean).join(" ").trim();
  }
  var rawStatus = String(pick_(flat, ["status", "data.attributes.status", "event"]) || "Registered");
  var status = "Registered";
  var lowered = rawStatus.toLowerCase();
  if (lowered.indexOf("cancel") !== -1 || lowered.indexOf("refund") !== -1) {
    status = "Cancelled";
  } else if (lowered.indexOf("wait") !== -1) {
    status = "Waitlist";
  }

  var dateValue = pick_(flat, ["registered_at", "created_at", "created", "data.attributes.created_at", "occurred_at"]);
  var parsedDate = dateValue ? new Date(dateValue) : new Date();
  if (isNaN(parsedDate.getTime())) {
    parsedDate = new Date();
  }

  return {
    name: name,
    email: pick_(flat, ["email", "attendee.email", "data.attributes.email"]),
    ticketType: pick_(flat, ["ticket_type", "ticket_class", "ticket.name", "data.attributes.ticket_name", "ticketType"]),
    status: status,
    country: pick_(flat, ["country", "attendee.country", "data.attributes.country"]),
    timeZone: pick_(flat, ["time_zone", "timeZone", "tz", "attendee.time_zone"]),
    source: pick_(flat, ["source", "utm_source", "utm.source", "context.utm_source", "utm"]),
    orgType: pick_(flat, ["organization_type", "org_type", "orgType"]),
    date: parsedDate
  };
}

function firstValue_(namedValues, title) {
  if (!namedValues || !title) return "";
  var raw = namedValues[title];
  if (raw == null) return "";
  if (Object.prototype.toString.call(raw) === "[object Array]") {
    return raw.length ? String(raw[0]).trim() : "";
  }
  return String(raw).trim();
}

function looksLikeBio_(text) {
  if (!text) return false;
  var t = String(text).trim().toLowerCase();
  if (!t || t === "no" || t === "n" || t === "later" || t === "tbd") return false;
  return t.length >= 40 || t === "yes";
}

function nextPrefixedId_(sheet, idColumn, prefix) {
  var values = sheet.getRange(4, idColumn, Math.max(sheet.getLastRow() - 3, 1), 1).getValues();
  var maxN = 0;
  for (var i = 0; i < values.length; i++) {
    var raw = String(values[i][0] || "");
    if (raw.indexOf(prefix) === 0) {
      var n = parseInt(raw.slice(prefix.length), 10);
      if (!isNaN(n) && n > maxN) maxN = n;
    }
  }
  var next = maxN + 1;
  var pad = next < 1000 ? ("000" + next).slice(-3) : String(next);
  return prefix + pad;
}

function parseJsonBody_(e) {
  if (!e || !e.postData || !e.postData.contents) {
    throw new Error("Empty POST body.");
  }
  try {
    return JSON.parse(e.postData.contents);
  } catch (err) {
    throw new Error("Body was not valid JSON.");
  }
}

function requireSharedSecret_(e) {
  var expected = PropertiesService.getScriptProperties().getProperty("WEBHOOK_SHARED_SECRET");
  if (!expected) {
    throw new Error("Unauthorized: WEBHOOK_SHARED_SECRET is not configured.");
  }
  var headerSecret = "";
  if (e && e.headers) {
    headerSecret = e.headers["X-Webhook-Secret"] || e.headers["x-webhook-secret"] || "";
  }
  var body = {};
  try {
    body = parseJsonBody_(e);
  } catch (err) {
    body = {};
  }
  var bodySecret = body && body.secret ? String(body.secret) : "";
  if (!timingSafeEqual_(headerSecret, expected) && !timingSafeEqual_(bodySecret, expected)) {
    throw new Error("Unauthorized: missing or incorrect shared secret.");
  }
}

function timingSafeEqual_(left, right) {
  var a = String(left == null ? "" : left);
  var b = String(right == null ? "" : right);
  var mismatch = a.length ^ b.length;
  var n = a.length > b.length ? a.length : b.length;
  var i;
  for (i = 0; i < n; i++) {
    var ca = i < a.length ? a.charCodeAt(i) : 0;
    var cb = i < b.length ? b.charCodeAt(i) : 0;
    mismatch |= ca ^ cb;
  }
  return mismatch === 0;
}

function pick_(flat, keys) {
  for (var i = 0; i < keys.length; i++) {
    if (Object.prototype.hasOwnProperty.call(flat, keys[i]) && flat[keys[i]] != null && flat[keys[i]] !== "") {
      return flat[keys[i]];
    }
  }
  return "";
}

function flatten_(obj, prefix) {
  var out = {};
  if (obj == null || typeof obj !== "object") return out;
  var keys = Object.keys(obj);
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    var path = prefix ? prefix + "." + key : key;
    var val = obj[key];
    if (val && typeof val === "object" && Object.prototype.toString.call(val) !== "[object Array]") {
      var nested = flatten_(val, path);
      var nk = Object.keys(nested);
      for (var j = 0; j < nk.length; j++) {
        out[nk[j]] = nested[nk[j]];
      }
    } else {
      out[path] = val;
    }
  }
  return out;
}

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
