/**
 * Weekly Slack summary of the headline KPIs.
 *
 * The webhook URL is read from Script Properties — never from this file.
 *
 * Script Properties
 * -----------------
 *   SLACK_WEBHOOK_URL   Incoming webhook URL from Slack (required to post).
 *   DRY_RUN             "true" (default) logs the message and does not post.
 *                       Set to "false" only when you are ready to send.
 *
 * How to install
 * --------------
 * 1. Create an Incoming Webhook in your Slack workspace (or a Zap that
 *    accepts a JSON payload). Copy the URL into Script Properties.
 * 2. Run setupWeeklyTrigger() once from the editor. It creates a weekly
 *    time-based trigger for Monday 09:00 in America/New_York.
 * 3. Run dryRunWeeklySummary() first. Check Executions → Logs.
 * 4. When the text looks right, set DRY_RUN to "false" and run
 *    postWeeklySummary() once yourself before trusting the trigger.
 */

var SLACK_PROPERTY = "SLACK_WEBHOOK_URL";
var DRY_RUN_PROPERTY = "DRY_RUN";

/**
 * Create (or replace) the Monday 09:00 Eastern weekly trigger.
 */
function setupWeeklyTrigger() {
  var existing = ScriptApp.getProjectTriggers();
  for (var i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === "postWeeklySummary") {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }
  ScriptApp.newTrigger("postWeeklySummary")
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.MONDAY)
    .atHour(9)
    .inTimezone("America/New_York")
    .create();
  Logger.log("Weekly trigger set: Mondays at 09:00 America/New_York, handler postWeeklySummary.");
}

/**
 * Always logs, never posts. Safe to run any time.
 */
function dryRunWeeklySummary() {
  var message = buildWeeklyMessage_();
  Logger.log("[DRY RUN] Would post to Slack:\n" + message);
  return message;
}

/**
 * Entry point for the weekly trigger. Honours DRY_RUN (default true).
 */
function postWeeklySummary() {
  var message = buildWeeklyMessage_();
  if (isDryRun_()) {
    Logger.log("[DRY RUN] DRY_RUN is not 'false'. Message not posted:\n" + message);
    return message;
  }
  var url = PropertiesService.getScriptProperties().getProperty(SLACK_PROPERTY);
  if (!url) {
    throw new Error(
      "Script Property " + SLACK_PROPERTY + " is not set. Add the incoming webhook URL in Project Settings → Script Properties. Do not paste it into this file."
    );
  }
  var response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({ text: message }),
    muteHttpExceptions: true
  });
  Logger.log("Slack response: " + response.getResponseCode() + " " + response.getContentText());
  if (response.getResponseCode() >= 300) {
    throw new Error("Slack webhook returned HTTP " + response.getResponseCode());
  }
  return message;
}

function isDryRun_() {
  var raw = PropertiesService.getScriptProperties().getProperty(DRY_RUN_PROPERTY);
  if (raw == null || raw === "") return true;
  return String(raw).toLowerCase() !== "false";
}

/**
 * Read the five headline rows from the Summary tab (rows 6-10) plus days to event.
 * Blank headline IDs are skipped, so you can show 3, 4 or 5 numbers.
 */
function buildWeeklyMessage_() {
  var ss = SpreadsheetApp.getActive();
  var summary = ss.getSheetByName("Summary");
  var config = ss.getSheetByName("Config");
  if (!summary || !config) {
    throw new Error("Missing Summary or Config tab.");
  }

  var eventName = config.getRange("B4").getDisplayValue() || "Summit";
  var eventMonth = config.getRange("B5").getDisplayValue();
  var eventDate = config.getRange("B6").getDisplayValue();
  var days = summary.getRange("F3").getDisplayValue();
  var lines = [];
  lines.push("*" + eventName + "* — weekly snapshot");
  if (eventMonth || eventDate) {
    lines.push("Event: " + eventMonth + " (placeholder date " + eventDate + ", " + days + " days to go).");
  }
  lines.push("");

  var headlines = summary.getRange("A6:E10").getDisplayValues();
  var any = false;
  for (var i = 0; i < headlines.length; i++) {
    var id = headlines[i][1];
    var label = headlines[i][2];
    var value = headlines[i][3];
    var unit = headlines[i][4];
    if (!id) continue;
    any = true;
    lines.push("• *" + label + "*: " + formatHeadline_(value, unit));
  }
  if (!any) {
    lines.push("No headline KPIs selected. Set Config cells B14:B18 to KPI IDs from the Summary catalog.");
  }

  lines.push("");
  lines.push("_Source: the summit dashboard Google Sheet. This is an automated summary._");
  return lines.join("\n");
}

function formatHeadline_(value, unit) {
  var text = String(value == null ? "" : value).trim();
  var u = String(unit || "").trim();
  if (!u || u === "count" || u === "days" || u === "score") {
    return u && u !== "count" ? text + " " + u : text;
  }
  if (u === "ratio") {
    return text; // the Sheet already formats 0.0% on catalog cells; display values vary
  }
  if (u === "currency") {
    return text.indexOf("$") === 0 ? text : "$" + text;
  }
  return text + (u ? " " + u : "");
}
