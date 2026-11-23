/**
 * Optional published-to-web CSV URLs for the live Google Sheet.
 *
 * Leave every URL as an empty string to use the bundled example CSVs in data/.
 *
 * PRIVACY WARNING
 * Google "Publish to web" makes that data visible to anyone with the link
 * (and often findable more widely). Only publish non-sensitive aggregates.
 * Never publish a sheet that contains real attendee names, emails, or other
 * personal data. The Registrations tab in this starter kit is fictional and
 * still should not be published once you replace it with real rows.
 *
 * To publish a single tab as CSV (after you have reviewed the contents):
 *   File → Share → Publish to web → pick the tab → CSV.
 * The URL looks like:
 *   https://docs.google.com/spreadsheets/d/e/YOUR_PUBLICATION_ID/pub?gid=YOUR_GID&single=true&output=csv
 *
 * Do not commit a URL that points at real personal data.
 */
window.SUMMIT_DASHBOARD_CONFIG = {
  csvUrls: {
    config: "",
    timeline: "",
    speakers: "",
    agenda: "",
    registrations: "",
    sponsors: "",
    budget: "",
    tasks: "",
    risks: "",
    postEvent: ""
  }
};
