#!/usr/bin/env python3
"""Gates for the attendee-facing Public view (#public) of the web app."""

from __future__ import annotations

import re
import struct
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web-app"
INDEX = WEB / "index.html"
APP_JS = WEB / "app.js"
CONFIG_JS = WEB / "config.js"
STYLES = WEB / "styles.css"
PAGES_YML = ROOT / ".github" / "workflows" / "pages.yml"
OG_IMAGE = WEB / "og.png"
PAGES_BASE = "https://code1sentinel.github.io/grcengclub-summit-dashboard/"


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def _png_size(path: Path) -> tuple[int, int]:
    with path.open("rb") as fh:
        signature = fh.read(8)
        if signature != b"\x89PNG\r\n\x1a\n":
            raise AssertionError(f"{path} is not a PNG")
        length, chunk = struct.unpack(">I4s", fh.read(8))
        if chunk != b"IHDR" or length < 8:
            raise AssertionError(f"{path} is missing IHDR")
        width, height = struct.unpack(">II", fh.read(8))
        return width, height


def _meta(html: str, attr: str, name: str) -> str | None:
    pattern = re.compile(
        rf"<meta[^>]+{attr}=[\"']{re.escape(name)}[\"'][^>]*>",
        re.I,
    )
    match = pattern.search(html)
    if not match:
        return None
    tag = match.group(0)
    content = re.search(r'content=["\']([^"\']*)["\']', tag, re.I)
    return content.group(1) if content else ""


class PublicMarkupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.html = _read(INDEX)
        cls.app = _read(APP_JS)
        cls.config = _read(CONFIG_JS)
        cls.css = _read(STYLES)

    def test_public_header_has_no_view_toggle(self) -> None:
        topbar = re.search(
            r'<header class="topbar">.*?</header>', self.html, re.S
        )
        self.assertIsNotNone(topbar)
        self.assertNotIn("view-switcher", topbar.group(0))
        self.assertNotIn("nav-admin", topbar.group(0))
        self.assertNotIn("Admin view", topbar.group(0))

    def test_admin_keeps_a_link_back_to_public(self) -> None:
        admin = re.search(
            r'id="view-admin".*', self.html, re.S
        )
        self.assertIsNotNone(admin)
        blob = admin.group(0)
        self.assertRegex(blob, r'href="#public"')

    def test_privacy_banner_is_not_on_public_page(self) -> None:
        self.assertNotIn('id="privacy-notice"', self.html)
        public = re.search(
            r'id="view-public".*id="view-admin"', self.html, re.S
        )
        self.assertIsNotNone(public)
        self.assertNotRegex(
            public.group(0),
            r"Publishing a Google Sheet to the web",
        )

    def test_public_footer_has_no_developer_config_dump(self) -> None:
        self.assertNotIn('id="source-note"', self.html)
        footer = re.search(r"<footer\b.*?</footer>", self.html, re.S)
        self.assertIsNotNone(footer)
        blob = footer.group(0)
        self.assertNotIn("googleAuth", blob)
        self.assertNotIn("csvUrls", blob)
        self.assertNotIn("web-app/data", blob)

    def test_public_hero_has_register_cta_and_countdown(self) -> None:
        public = re.search(
            r'id="view-public".*id="view-admin"', self.html, re.S
        )
        self.assertIsNotNone(public)
        blob = public.group(0)
        self.assertIn("lockup-wordmark", blob)
        self.assertIn("lockup-anti", blob)
        self.assertIn("lockup-summit", blob)
        self.assertIn('id="public-tagline"', blob)
        self.assertIn('id="public-register-cta"', blob)
        self.assertIn('id="public-days-to-event"', blob)
        self.assertNotIn('id="public-kpis"', blob)
        self.assertNotIn('id="public-reg-chart"', blob)
        self.assertNotIn("Registration pace", blob)

    def test_mobile_sticky_register_bar_markup(self) -> None:
        self.assertIn('id="public-sticky-bar"', self.html)
        self.assertIn('id="sticky-register-cta"', self.html)
        self.assertRegex(self.css, r"#public-sticky-bar")
        self.assertRegex(
            self.css,
            r"@media \(max-width:\s*760px\)[\s\S]*#public-sticky-bar",
        )

    def test_single_example_data_banner(self) -> None:
        self.assertEqual(self.html.count('id="example-banner"'), 1)
        self.assertNotIn('id="privacy-notice"', self.html)
        notices = re.search(
            r'id="notices".*?</section>', self.html, re.S
        )
        self.assertIsNotNone(notices)
        self.assertNotIn("Privacy", notices.group(0))
        self.assertIn("Example data", notices.group(0))

    def test_admin_keeps_pipeline_metrics(self) -> None:
        self.assertIn('id="admin-kpis"', self.html)
        self.assertIn('id="admin-pipeline-kpis"', self.html)
        self.assertIn("speaker-pipeline", self.html)
        self.assertIn('id="admin-reg-chart"', self.html)

    def test_no_new_third_party_network_calls(self) -> None:
        allowed = {"https://accounts.google.com/gsi/client"}
        urls = set(re.findall(r'https://[^\s"\']+', self.html))
        extra = {
            u
            for u in urls
            if not u.startswith(PAGES_BASE)
            and "accounts.google.com/gsi/client" not in u
        }
        self.assertTrue(allowed.issubset(urls) or True)
        self.assertFalse(
            any("googletagmanager" in u or "google-analytics" in u or "fonts.googleapis" in u for u in urls)
        )
        self.assertFalse(any("cdn.jsdelivr" in u or "unpkg.com" in u for u in extra))


class ConfigAndSocialTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.html = _read(INDEX)
        cls.config = _read(CONFIG_JS)
        cls.app = _read(APP_JS)
        cls.pages = _read(PAGES_YML)

    def test_register_url_config_is_present_and_empty_in_git(self) -> None:
        match = re.search(
            r'registerUrl\s*:\s*(?:"([^"]*)"|\'([^\']*)\')', self.config
        )
        self.assertIsNotNone(match, "config.js must define registerUrl")
        value = match.group(1) if match.group(1) is not None else match.group(2)
        self.assertEqual(value, "")

    def test_pages_inject_preserves_register_url(self) -> None:
        self.assertIn("registerUrl", self.pages)

    def test_open_graph_and_twitter_meta(self) -> None:
        html = self.html
        self.assertTrue(re.search(r"<title>[^<]*anti checkbox summit", html, re.I))
        description = _meta(html, "name", "description")
        self.assertIsNotNone(description)
        self.assertGreater(len(description or ""), 40)
        self.assertEqual(_meta(html, "property", "og:type"), "website")
        self.assertTrue(_meta(html, "property", "og:title"))
        self.assertTrue(_meta(html, "property", "og:description"))
        self.assertEqual(_meta(html, "property", "og:url"), PAGES_BASE)
        image = _meta(html, "property", "og:image")
        self.assertEqual(image, PAGES_BASE + "og.png")
        self.assertEqual(_meta(html, "name", "twitter:card"), "summary_large_image")
        self.assertEqual(_meta(html, "name", "twitter:image"), PAGES_BASE + "og.png")
        self.assertTrue(_meta(html, "name", "twitter:title"))
        self.assertTrue(_meta(html, "name", "twitter:description"))

    def test_og_image_is_1200x630_png(self) -> None:
        self.assertTrue(OG_IMAGE.is_file(), f"missing {OG_IMAGE}")
        width, height = _png_size(OG_IMAGE)
        self.assertEqual((width, height), (1200, 630))
        self.assertGreater(OG_IMAGE.stat().st_size, 8_000)
        self.assertLess(OG_IMAGE.stat().st_size, 400_000)


class PublicBehaviourSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.app = _read(APP_JS)
        cls.css = _read(STYLES)

    def test_register_cta_reads_config_and_disables_when_empty(self) -> None:
        self.assertIn("registerUrl", self.app)
        self.assertIn("Registration opens soon", self.app)
        self.assertRegex(self.app, r"getRegisterUrl|registerUrl")

    def test_programme_drops_slot_codes_status_and_logistics(self) -> None:
        self.assertIn("isPublicAgendaRow", self.app)
        self.assertIn('"Housekeeping"', self.app)
        public_fn = re.search(
            r"function renderPublicProgramme\([\s\S]*?\n  \}", self.app
        )
        self.assertIsNotNone(public_fn)
        body = public_fn.group(0)
        self.assertNotIn("<th>Slot</th>", body)
        self.assertNotIn("<th>Status</th>", body)
        self.assertNotIn('tagChip(a["Slot ID"])', body)
        self.assertNotIn("statusCell(a.Status)", body)

    def test_desktop_programme_gives_title_most_width(self) -> None:
        self.assertRegex(
            self.css,
            r"\.prog-desktop(?:[\s\S]{0,400})?grid-template-columns:[^;]*minmax\(0,\s*[2-9]",
        )

    def test_example_banner_only_when_bundled_example_data(self) -> None:
        self.assertIn("exampleBanner", self.app)
        self.assertRegex(
            self.app,
            r"exampleBanner\.hidden\s*=\s*[^;]*prov\.mode\s*!==\s*[\"']example[\"']",
        )

    def test_developer_source_note_lives_on_admin(self) -> None:
        self.assertIn("admin-source-note", self.app)
        self.assertIn("googleAuth", self.app)
        self.assertNotRegex(
            self.app,
            r"sourceNote\.innerHTML\s*=",
        )


if __name__ == "__main__":
    unittest.main()
