#!/usr/bin/env python3
"""Prove the CI gates fail on planted bad input and pass on the kit as committed."""

from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from repo_gates import (  # noqa: E402
    CODE_GS,
    CONFIG_JS,
    CSV_DIRS,
    ROOT,
    check_brand_tokens,
    check_config_js,
    check_constant_time_compare,
    check_example_emails,
    check_fail_closed,
    check_repo,
)

FAIL_OPEN_SOURCE = """
function requireSharedSecret_(e) {
  var expected = PropertiesService.getScriptProperties().getProperty("WEBHOOK_SHARED_SECRET");
  if (!expected) {
    Logger.log("WEBHOOK_SHARED_SECRET is not set. Set it before using this endpoint with real data.");
    return;
  }
  var headerSecret = e.headers["X-Webhook-Secret"] || "";
  var bodySecret = "";
  if (headerSecret !== expected && bodySecret !== expected) {
    throw new Error("Unauthorized: missing or incorrect shared secret.");
  }
}
"""

FAIL_CLOSED_SOURCE = """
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

function requireSharedSecret_(e) {
  var expected = PropertiesService.getScriptProperties().getProperty("WEBHOOK_SHARED_SECRET");
  if (!expected) {
    throw new Error("Unauthorized: WEBHOOK_SHARED_SECRET is not configured.");
  }
  var headerSecret = "";
  if (e && e.headers) {
    headerSecret = e.headers["X-Webhook-Secret"] || e.headers["x-webhook-secret"] || "";
  }
  var bodySecret = "";
  if (!timingSafeEqual_(headerSecret, expected) && !timingSafeEqual_(bodySecret, expected)) {
    throw new Error("Unauthorized: missing or incorrect shared secret.");
  }
}
"""

EMPTY_CONFIG = """
window.SUMMIT_DASHBOARD_CONFIG = {
  registerUrl: "",
  googleAuth: {
    clientId: "",
    spreadsheetId: ""
  },
  csvUrls: {
    config: "",
    timeline: ""
  }
};
"""

NONEMPTY_CONFIG = """
window.SUMMIT_DASHBOARD_CONFIG = {
  registerUrl: "",
  googleAuth: {
    clientId: "123.apps.googleusercontent.com",
    spreadsheetId: "1ABC-not-a-real-sheet"
  },
  csvUrls: {
    config: "",
    registrations: "https://docs.google.com/spreadsheets/d/e/FAKE/pub?output=csv"
  }
};
"""

NONEMPTY_REGISTER_URL = """
window.SUMMIT_DASHBOARD_CONFIG = {
  registerUrl: "https://example.com/tickets",
  googleAuth: {
    clientId: "",
    spreadsheetId: ""
  },
  csvUrls: {
    config: ""
  }
};
"""


class EmailGateTests(unittest.TestCase):
    def test_example_com_is_allowed(self) -> None:
        with tempfile.TemporaryDirectory() as raw:
            folder = Path(raw)
            (folder / "Speakers.csv").write_text(
                "morgan.patel@example.com\n", encoding="utf-8"
            )
            self.assertEqual(check_example_emails([folder]), [])

    def test_other_domain_fails_and_names_file(self) -> None:
        with tempfile.TemporaryDirectory() as raw:
            folder = Path(raw)
            path = folder / "Registrations.csv"
            path.write_text("ada@lovelace.org\n", encoding="utf-8")
            errors = check_example_emails([folder])
            self.assertTrue(errors)
            blob = "\n".join(errors)
            self.assertIn("Registrations.csv", blob)
            self.assertIn("ada@lovelace.org", blob)

    def test_committed_csvs_are_example_only(self) -> None:
        self.assertEqual(check_example_emails(CSV_DIRS), [])


class ConfigGateTests(unittest.TestCase):
    def test_empty_config_is_allowed(self) -> None:
        self.assertEqual(check_config_js(EMPTY_CONFIG, "config.js"), [])

    def test_nonempty_google_auth_fails(self) -> None:
        errors = check_config_js(NONEMPTY_CONFIG, "config.js")
        blob = "\n".join(errors)
        self.assertIn("config.js", blob)
        self.assertIn("googleAuth.clientId", blob)
        self.assertIn("googleAuth.spreadsheetId", blob)

    def test_nonempty_csv_url_fails(self) -> None:
        errors = check_config_js(NONEMPTY_CONFIG, "config.js")
        blob = "\n".join(errors)
        self.assertIn("csvUrls.registrations", blob)

    def test_nonempty_register_url_fails(self) -> None:
        errors = check_config_js(NONEMPTY_REGISTER_URL, "config.js")
        blob = "\n".join(errors)
        self.assertIn("config.js", blob)
        self.assertIn("registerUrl", blob)

    def test_committed_config_is_empty(self) -> None:
        text = CONFIG_JS.read_text(encoding="utf-8")
        self.assertEqual(check_config_js(text, str(CONFIG_JS)), [])


class FailClosedGateTests(unittest.TestCase):
    def test_fail_open_return_is_reported(self) -> None:
        errors = check_fail_closed(FAIL_OPEN_SOURCE, "Code.gs")
        blob = "\n".join(errors)
        self.assertIn("fails open", blob)
        self.assertIn("Code.gs", blob)

    def test_throw_on_missing_secret_is_allowed(self) -> None:
        self.assertEqual(check_fail_closed(FAIL_CLOSED_SOURCE, "Code.gs"), [])

    def test_triple_equals_secret_compare_is_reported(self) -> None:
        errors = check_constant_time_compare(FAIL_OPEN_SOURCE, "Code.gs")
        blob = "\n".join(errors)
        self.assertIn("constant-time", blob)

    def test_live_code_is_fail_closed(self) -> None:
        source = CODE_GS.read_text(encoding="utf-8")
        self.assertEqual(check_fail_closed(source, str(CODE_GS)), [])
        self.assertEqual(check_constant_time_compare(source, str(CODE_GS)), [])


def _planted_github_pat() -> str:
    hex_chunk = "0123456789abcdef"
    return "%s_%s%s" % ("ghp", hex_chunk * 2, "1234")


class GitleaksGateTests(unittest.TestCase):
    def test_planted_secret_is_detected(self) -> None:
        binary = shutil.which("gitleaks")
        self.assertIsNotNone(binary, "gitleaks must be installed for CI")
        with tempfile.TemporaryDirectory() as raw:
            planted = Path(raw) / "leak.txt"
            planted.write_text(
                "github_token = %s\n" % _planted_github_pat(),
                encoding="utf-8",
            )
            result = subprocess.run(
                [
                    binary,
                    "detect",
                    "--source",
                    raw,
                    "--no-git",
                    "--exit-code",
                    "1",
                    "--redact",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertNotEqual(
                result.returncode,
                0,
                "gitleaks should fail on a planted GitHub PAT:\n"
                + result.stdout
                + result.stderr,
            )


def _brand_tree(raw: str) -> Path:
    root = Path(raw)
    source = (
        ":root { --grc-orange: #E8650A; --fg-1: #F5F5F5; }\n"
        ".lockup { min-width: 0; }\n"
    )
    (root / "shared").mkdir()
    (root / "web-app").mkdir()
    (root / "app" / "client").mkdir(parents=True)
    (root / "shared" / "brand.css").write_text(source, encoding="utf-8")
    (root / "web-app" / "brand.css").write_text(source, encoding="utf-8")
    (root / "app" / "client" / "brand.css").write_text(source, encoding="utf-8")
    import_line = '@import url("brand.css");\n'
    (root / "web-app" / "styles.css").write_text(import_line, encoding="utf-8")
    (root / "app" / "client" / "styles.css").write_text(
        import_line, encoding="utf-8"
    )
    return root


class BrandGateTests(unittest.TestCase):
    def test_matching_copies_are_allowed(self) -> None:
        with tempfile.TemporaryDirectory() as raw:
            self.assertEqual(check_brand_tokens(_brand_tree(raw)), [])

    def test_stale_copy_fails_and_names_token(self) -> None:
        with tempfile.TemporaryDirectory() as raw:
            root = _brand_tree(raw)
            (root / "web-app" / "brand.css").write_text(
                ":root { --grc-orange: #000000; --fg-1: #F5F5F5; }\n",
                encoding="utf-8",
            )
            errors = check_brand_tokens(root)
            blob = "\n".join(errors)
            self.assertIn("web-app/brand.css", blob)
            self.assertIn("--grc-orange", blob)

    def test_divergent_token_in_styles_fails(self) -> None:
        with tempfile.TemporaryDirectory() as raw:
            root = _brand_tree(raw)
            (root / "app" / "client" / "styles.css").write_text(
                '@import url("brand.css");\n'
                ":root { --grc-orange: #111111; }\n",
                encoding="utf-8",
            )
            errors = check_brand_tokens(root)
            blob = "\n".join(errors)
            self.assertIn("app/client/styles.css", blob)
            self.assertIn("--grc-orange", blob)

    def test_committed_brand_copies_match(self) -> None:
        self.assertEqual(check_brand_tokens(ROOT), [])


class RepoGateTests(unittest.TestCase):
    def test_committed_tree_passes(self) -> None:
        self.assertEqual(check_repo(ROOT), [])


if __name__ == "__main__":
    unittest.main()
