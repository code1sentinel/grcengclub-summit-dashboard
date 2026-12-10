/**
 * Configuration for the Summit 2027 web dashboard.
 *
 * Leave every value as an empty string to run both Public view and Admin view
 * against the bundled EXAMPLE DATA in web-app/data/.
 *
 * 1. ADMIN VIEW (recommended for real data): googleAuth
 *    Uses Google Identity Services (GIS) OAuth in the browser to read your
 *    private Google Sheet via Sheets API v4 (values:batchGet).
 *    - Access is enforced by the Google Sheet's Share permissions (keep the
 *      Sheet Restricted; only shared organiser accounts can sign in and read).
 *    - Registrations are requested as Registrations!A3:H5000 only, so columns
 *      I (Attendee name) and J (Email) are never downloaded to the browser.
 *    - An OAuth Web Client ID is public by design (origin-restricted in Google
 *      Cloud Console). Never place a Client Secret or API key in this file.
 *    - Step-by-step setup: docs/GOOGLE_AUTH_SETUP.md
 *
 * 2. PUBLIC VIEW (optional): csvUrls
 *    PRIVACY WARNING: Google "Publish to web" makes a tab public to anyone on
 *    the internet. Only publish non-sensitive aggregate or public tabs (such as
 *    a curated public agenda or confirmed sponsors). Never publish a tab that
 *    contains real attendee names, emails, or other personal data.
 *
 * 3. PUBLIC REGISTER BUTTON: registerUrl
 *    Public Eventbrite / Luma / Tito URL for the attendee Register CTA.
 *    Leave empty to show a disabled "Registration opens soon" button.
 *    This is a public page URL, not a secret. Never put API keys here.
 */
window.SUMMIT_DASHBOARD_CONFIG = {
  registerUrl: "",
  googleAuth: {
    clientId: "",
    spreadsheetId: ""
  },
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
