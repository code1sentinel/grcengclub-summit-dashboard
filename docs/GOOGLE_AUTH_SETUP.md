# Google Sign-In setup for Admin view

This guide connects the **Admin view** (`#admin`) of the optional web dashboard to your **private** summit Google Sheet using Google Identity Services (GIS) OAuth and the Google Sheets API v4.

You do not need this setup to preview the dashboard. When `googleAuth.clientId` and `googleAuth.spreadsheetId` are left empty in `web-app/config.js`, both `#public` and `#admin` run against the bundled **EXAMPLE DATA** in `web-app/data/`.

Google Cloud Console menu labels move occasionally. If a menu name looks slightly different, use the search bar at the top of the Google Cloud Console to jump straight to **Google Sheets API**, **Google Auth Platform**, or **Credentials**.

---

## Before you start: how privacy and security work

The web app has two views: **Public view** (`#public`) and **Admin view** (`#admin`). Admin view uses Google Sign-In instead of Google’s “Publish to web” so your live Sheet stays private to organisers.

Four separate layers protect your summit data:

1. **The OAuth Web Client ID is public by design.** It identifies the browser app to Google and is restricted by origin in Google Cloud Console. Having the Client ID alone does **not** grant access to any Google Sheet. **Never** copy, paste, or commit a **Client Secret**, an API key, or a Service Account JSON key into `web-app/config.js` or anywhere in git.
2. **Google Sheet Share permissions enforce who can view `#admin`.** Keep the Sheet’s **General access** set to **Restricted**. Only Google accounts explicitly shared on the Sheet (as Viewer or Editor) can fetch data after signing in. Anyone else receives an HTTP `403` error from Google.
3. **Minimal scope and column-level personal data exclusion.** Admin view requests only `https://www.googleapis.com/auth/spreadsheets.readonly` (it can never write to your Sheet). When calling `values:batchGet`, it requests **`Registrations!A3:H5000` only**. Columns `I` (`Attendee name`) and `J` (`Email`) are never requested or downloaded to the browser. If you insert columns before column `I` on `Registrations`, update `SHEETS_BATCH_RANGES` in `web-app/app.js` at the same time.
4. **Memory-only tokens.** Your OAuth access token stays in browser tab memory for about 1 hour. Clicking **Sign out** revokes the token (`google.accounts.oauth2.revoke`), clears the rendered Admin view from the page, and returns to the Sign-In gate. Closing the tab also discards the token.

### Privacy note for Public view (`csvUrls`)

If you later configure `csvUrls` in `web-app/config.js` for **Public view**, remember that Google’s **File → Share → Publish to web** makes a tab public to anyone on the internet:

- **Never** publish the raw `Registrations` tab (contains attendee names and emails), the raw `Speakers` tab (column `D` contains speaker emails), or the raw `Sponsors` tab (contains unannounced prospects and dollar amounts).
- Instead, publish **sanitised or aggregate helper tabs** only (for example, a helper tab with confirmed speaker names/organisations/titles and no email column, or a published `Filled` agenda tab).
- **Header-row caveat:** `web-app/app.js` expects column headers on **row 1** for `csvUrls` (matching the bundled files in `web-app/data/`). Starter-template tabs have an `EXAMPLE DATA` banner on row 1 and headers on row 3 (or row 4 on `Budget and tasks`). Any published helper tab you create for `csvUrls` should start with clean column headers on row 1.

---

## Step 1: Create (or pick) a Google Cloud project

1. Sign in to the [Google Cloud Console](https://console.cloud.google.com/) with the Google account that will manage the dashboard.
2. Click the project selector at the top left and choose **New project** (or pick an existing club project).
3. Name it something clear, such as `summit-2027-dashboard`, and click **Create**.
4. Make sure the new project is selected in the top-left project picker.

No billing account is required. Reading a summit Sheet from a small organising team stays comfortably inside Google Sheets API’s free quota.

---

## Step 2: Enable the Google Sheets API

1. In the left menu (or search bar), open **APIs & Services → Library**.
2. Search for **Google Sheets API**.
3. Open **Google Sheets API** and click **Enable**.

**What you should see:** The API status page shows **API Enabled** with a button to Manage it.

---

## Step 3: Configure the OAuth consent screen

1. Open **Google Auth Platform** (in some consoles this still appears as **APIs & Services → OAuth consent screen**).
2. Click **Get started** (or **Branding** / **Audience** if already started) and fill in:
   - **App name:** `GRC Engineering Club Summit 2027 Dashboard` (or similar).
   - **User support email:** your organiser email address.
   - **Developer contact information:** your organiser email address.
3. Choose the **Audience** (User Type):
   - **Internal (recommended if everyone uses the same Google Workspace organisation):** Only accounts in your Workspace organisation can sign in. You do not need to maintain a test-user list and Google does not show an “unverified app” warning.
   - **External (if organisers use personal `@gmail.com` accounts or mixed domains):** Leave the publishing status in **Testing**. Do **not** submit the app for Google verification — Testing mode works indefinitely for up to 100 listed test users. Open **Audience → Test users** and add the Google email address of every organiser who will use `#admin`.
     - Note: With an External app in Testing mode, each organiser will see Google’s “Google hasn’t verified this app” screen the first time they sign in. They can click **Advanced → Go to [App name]** to continue.
4. Under **Data Access** (or **Scopes**), you may optionally add `https://www.googleapis.com/auth/spreadsheets.readonly` so it is documented on the consent screen. The web app also requests this scope dynamically during sign-in.
5. Save your settings.

---

## Step 4: Create an OAuth 2.0 Web Client ID

1. Open **Google Auth Platform → Clients** (or **APIs & Services → Credentials → Create Credentials → OAuth client ID**).
2. Set **Application type** to **Web application**.
3. Give it a name such as `Summit Dashboard Web`.
4. Under **Authorized JavaScript origins**, add every exact origin where you will open the web app. Use **scheme + host + optional port only** — **no path and no trailing slash**:
   - Local preview:
     ```text
     http://localhost:8000
     ```
   - GitHub Pages (deployed automatically from `web-app/` by `.github/workflows/pages.yml`):
     ```text
     https://<your-github-owner>.github.io
     ```
     Do **not** include `/grcengclub-summit-dashboard` or a trailing `/` — Google matches the origin only and rejects paths here.
   - Custom domain (optional, if you add one later):
     ```text
     https://<your-domain>
     ```
5. Leave **Authorized redirect URIs** blank. The GIS browser Token flow uses a pop-up and does not require a redirect URI.
6. Click **Create**.
7. Copy **only** the **Client ID** (it ends in `.apps.googleusercontent.com`).
   - **Never copy or commit the Client Secret.** The browser dashboard does not use a Client Secret.

Google notes that changes to **Authorized JavaScript origins** can take **up to 5 minutes** to take effect.

---

## Step 5: Find your Spreadsheet ID and check Sheet sharing

1. Open your summit Google Sheet in the browser and look at the URL:
   ```text
   https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit#gid=0
   ```
   Copy only the `<SPREADSHEET_ID>` part between `/d/` and `/edit`.
2. Click **Share** (top right of Google Sheets):
   - Confirm **General access** is set to **Restricted**.
   - Confirm your Google account (and any other organiser who should view `#admin`) is listed as a **Viewer** or **Editor**.
3. Confirm the tab names match the starter template exactly:
   - `Config`
   - `Timeline`
   - `Speakers`
   - `Agenda`
   - `Registrations`
   - `Sponsors`
   - `Budget and tasks`
   - `Post-event`

---

## Step 6: Update `web-app/config.js` and test locally

Open `web-app/config.js` and fill in `googleAuth` with your Client ID and Spreadsheet ID (leave `csvUrls` blank unless you intentionally publish sanitised helper tabs for Public view):

```js
window.SUMMIT_DASHBOARD_CONFIG = {
  registerUrl: "",
  googleAuth: {
    clientId: "YOUR_OAUTH_WEB_CLIENT_ID.apps.googleusercontent.com",
    spreadsheetId: "YOUR_GOOGLE_SPREADSHEET_ID"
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
```

> **Note on committing `web-app/config.js`:** Keeping all fields as `""` in git keeps the repository in **EXAMPLE DATA** fallback mode for every learner. Neither a Web Client ID nor a Spreadsheet ID is a secret (both are visible in browser network requests whenever a hosted page runs, and neither grants Sheet access on its own), so committing them on a deployment branch is safe **only** if you are comfortable exposing the Spreadsheet ID and your Sheet’s General access stays **Restricted**. Otherwise, keep `web-app/config.js` blank in git and fill it locally. Never commit a Client Secret, API key, or real personal data.

Start a local web server from the `web-app/` folder:

```bash
cd web-app
python3 -m http.server 8000
```

Then open:

- `http://localhost:8000/#public`
- `http://localhost:8000/#admin`

### What you should see

**With `googleAuth` left empty (`EXAMPLE DATA` fallback):**
- Both `#public` and `#admin` load immediately from `web-app/data/*.csv`.
- The top bar shows the `EXAMPLE DATA` badge and the notice banner confirms fictional data is being shown.
- On `#admin`, the status strip displays **Previewing Admin view with EXAMPLE DATA** and a `Fallback mode` tag.

**With `googleAuth.clientId` and `spreadsheetId` configured:**
- Opening `http://localhost:8000/#admin` shows the **Sign in to read the private Google Sheet** gate immediately. Private organiser tables stay hidden until you sign in.
- Clicking **Sign in with Google** opens Google’s account chooser and asks for **View your Google Spreadsheets** (`spreadsheets.readonly`). Tick the permission checkbox and continue.
- Once loaded, the status strip shows a green dot, **Connected to private Google Sheet**, a `Registrations!A3:H5000` tag, a **Synced** timestamp, plus **Refresh** and **Sign out** buttons.
- **Verify PII exclusion in DevTools:** Open your browser’s **Network** tab, filter for `batchGet`, and inspect the query parameters on the `values:batchGet` request. You should see `ranges=Registrations!A3:H5000` (URL-encoded as `Registrations!A3%3AH5000`), and the JSON response should stop at column `H` (`Organization type`) with zero attendee names or emails.
- Clicking **Sign out** revokes the access token, clears the Admin dashboard from the page, and returns you to the Sign-In gate.

---

## Step 7: Troubleshooting (If it did not work)

| Symptom or error | Likely cause and fix |
| --- | --- |
| `origin_mismatch` or `redirect_uri_mismatch` in the Google pop-up | The browser’s exact origin is not listed under **Authorized JavaScript origins**. Make sure you opened `http://localhost:8000` (not `http://127.0.0.1:8000` unless you added that too), confirm your GitHub Pages origin has **no repo path and no trailing slash** (`https://<owner>.github.io`), and wait up to 5 minutes after saving in Google Cloud Console. |
| `Access blocked: ... has not completed the Google verification process` | Your OAuth consent screen is set to **External** in **Testing** mode, and the Google account you signed in with is not listed. Add that email under **Google Auth Platform → Audience → Test users** and try again. |
| `Google Sheets read-only permission was not granted` | On Google’s granular consent screen, the **View your Google Spreadsheets** checkbox was left unticked. Click **Sign in with Google** again and tick that checkbox. |
| `Access denied (403)` | Check three things: (1) your signed-in Google account is shared as Viewer or Editor on the Sheet, (2) **Google Sheets API** is enabled in the same Google Cloud project, and (3) you ticked the Sheets read-only permission checkbox during sign-in. |
| `Spreadsheet not found (404)` | `googleAuth.spreadsheetId` in `web-app/config.js` is wrong or contains the full Google Sheets URL instead of only the ID between `/d/` and `/edit`. |
| `Range error (400)` | A tab in your Sheet was renamed or deleted. Confirm the tab names match the starter template (`Config`, `Timeline`, `Speakers`, `Agenda`, `Registrations`, `Sponsors`, `Budget and tasks`, `Post-event`). |
| `Your Google session expired (401)` | Browser OAuth access tokens expire after about 1 hour. Click **Sign in with Google** to request a fresh token. |
| Pop-up blocked, closed immediately, or `Google Sign-In library has not loaded yet` | Allow pop-ups for `http://localhost:8000` (or your GitHub Pages domain). Check whether an ad blocker or privacy extension is blocking `https://accounts.google.com/gsi/client`. |
| `Load error` / `Could not load the data` on page open | You opened `web-app/index.html` directly from disk (`file://`). Start a local server with `cd web-app && python3 -m http.server 8000` and open `http://localhost:8000`. |
