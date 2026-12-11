#!/usr/bin/env python3
"""CI gates for example-only data, empty web-app config, brand copies, and a fail-closed webhook."""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CSV_DIRS = (ROOT / "template" / "csv", ROOT / "web-app" / "data")
CONFIG_JS = ROOT / "web-app" / "config.js"
CODE_GS = ROOT / "apps-script" / "Code.gs"
BRAND_IMPORT_RE = re.compile(
    r"""@import\s+(?:url\()?(?:\"brand\.css\"|'brand\.css')\)?"""
)
TOKEN_RE = re.compile(r"(--[A-Za-z0-9-]+)\s*:\s*([^;]+);")

EMAIL_RE = re.compile(r"(?i)\b[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}\b")
UNSAFE_SECRET_COMPARE = re.compile(
    r"(headerSecret|bodySecret)\s*[!=]==\s*expected"
)


def relpath(path: Path, root: Path = ROOT) -> str:
    try:
        return path.resolve().relative_to(root.resolve()).as_posix()
    except ValueError:
        return str(path)


def is_example_email(address: str) -> bool:
    domain = address.rsplit("@", 1)[-1].lower().rstrip(".")
    return domain == "example.com" or domain.endswith(".example.com")


def check_example_emails(
    dirs: list[Path] | tuple[Path, ...],
    root: Path | None = None,
) -> list[str]:
    errors: list[str] = []
    base = root or ROOT
    for folder in dirs:
        if not folder.is_dir():
            errors.append(f"{relpath(folder, base)}: directory is missing")
            continue
        for path in sorted(folder.rglob("*.csv")):
            text = path.read_text(encoding="utf-8")
            for match in EMAIL_RE.finditer(text):
                address = match.group(0)
                if not is_example_email(address):
                    errors.append(
                        f"{relpath(path, base)}: email not @example.com: {address}"
                    )
    return errors


def _strip_js_comments(text: str) -> str:
    out: list[str] = []
    i = 0
    n = len(text)
    in_str = None
    escape = False
    while i < n:
        c = text[i]
        if in_str:
            out.append(c)
            if escape:
                escape = False
            elif c == "\\":
                escape = True
            elif c == in_str:
                in_str = None
            i += 1
            continue
        if c in "\"'":
            in_str = c
            out.append(c)
            i += 1
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "/":
            nl = text.find("\n", i)
            i = n if nl < 0 else nl
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "*":
            end = text.find("*/", i + 2)
            i = n if end < 0 else end + 2
            continue
        out.append(c)
        i += 1
    return "".join(out)


def _object_after(text: str, key: str) -> str | None:
    match = re.search(rf"{re.escape(key)}\s*:\s*\{{", text)
    if not match:
        return None
    open_idx = match.end() - 1
    close_idx = _matching(text, open_idx, "{", "}")
    return text[open_idx + 1 : close_idx]


def _matching(text: str, start: int, open_ch: str, close_ch: str) -> int:
    depth = 0
    i = start
    n = len(text)
    in_str = None
    escape = False
    while i < n:
        c = text[i]
        if in_str:
            if escape:
                escape = False
            elif c == "\\":
                escape = True
            elif c == in_str:
                in_str = None
            i += 1
            continue
        if c in "\"'":
            in_str = c
            i += 1
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "/":
            nl = text.find("\n", i)
            i = n if nl < 0 else nl + 1
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "*":
            end = text.find("*/", i + 2)
            i = n if end < 0 else end + 2
            continue
        if c == open_ch:
            depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0:
                return i
        i += 1
    raise ValueError(f"unbalanced {open_ch}{close_ch}")


def check_config_js(text: str, label: str) -> list[str]:
    errors: list[str] = []
    stripped = _strip_js_comments(text)
    register = re.search(
        r"registerUrl\s*:\s*(?:\"([^\"]*)\"|'([^']*)')", stripped
    )
    if not register:
        errors.append(f"{label}: registerUrl is missing")
    else:
        value = (
            register.group(1)
            if register.group(1) is not None
            else register.group(2)
        )
        if value.strip():
            errors.append(f"{label}: registerUrl must be empty in git")

    google_auth = _object_after(stripped, "googleAuth")
    if google_auth is None:
        errors.append(f"{label}: googleAuth is missing")
    else:
        for key in ("clientId", "spreadsheetId"):
            match = re.search(
                rf"{key}\s*:\s*(?:\"([^\"]*)\"|'([^']*)')", google_auth
            )
            if not match:
                errors.append(f"{label}: googleAuth.{key} is missing")
                continue
            value = match.group(1) if match.group(1) is not None else match.group(2)
            if value.strip():
                errors.append(f"{label}: googleAuth.{key} must be empty in git")

    csv_urls = _object_after(stripped, "csvUrls")
    if csv_urls is None:
        errors.append(f"{label}: csvUrls is missing")
    else:
        for match in re.finditer(
            r"([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(?:\"([^\"]*)\"|'([^']*)')",
            csv_urls,
        ):
            key = match.group(1)
            value = match.group(2) if match.group(2) is not None else match.group(3)
            if value.strip():
                errors.append(f"{label}: csvUrls.{key} must be empty in git")
    return errors


def _function_body(source: str, name: str) -> str | None:
    match = re.search(rf"function\s+{re.escape(name)}\s*\(", source)
    if not match:
        return None
    paren = match.end() - 1
    after_args = _matching(source, paren, "(", ")") + 1
    i = after_args
    while i < len(source) and source[i] in " \t\r\n":
        i += 1
    if i >= len(source) or source[i] != "{":
        return None
    close = _matching(source, i, "{", "}")
    return source[i + 1 : close]


def _missing_secret_branch(body: str) -> str | None:
    match = re.search(r"if\s*\(\s*!expected\s*\)", body)
    if not match:
        return None
    i = match.end()
    while i < len(body) and body[i] in " \t\r\n":
        i += 1
    if i < len(body) and body[i] == "{":
        close = _matching(body, i, "{", "}")
        return body[i + 1 : close]
    semi = body.find(";", i)
    return body[i : semi + 1] if semi >= 0 else body[i:]


def check_fail_closed(source: str, label: str) -> list[str]:
    errors: list[str] = []
    body = _function_body(source, "requireSharedSecret_")
    if body is None:
        return [f"{label}: requireSharedSecret_ is missing"]
    branch = _missing_secret_branch(body)
    if branch is None:
        return [
            f"{label}: requireSharedSecret_ does not reject a missing secret"
        ]
    if re.search(r"\breturn\b", branch):
        errors.append(
            f"{label}: requireSharedSecret_ fails open "
            "(returns when WEBHOOK_SHARED_SECRET is unset)"
        )
    if not re.search(r"\bthrow\b", branch):
        errors.append(
            f"{label}: requireSharedSecret_ must throw when "
            "WEBHOOK_SHARED_SECRET is unset"
        )
    return errors


def check_constant_time_compare(source: str, label: str) -> list[str]:
    errors: list[str] = []
    if "function timingSafeEqual_" not in source:
        errors.append(f"{label}: timingSafeEqual_ is missing")
    body = _function_body(source, "requireSharedSecret_")
    if body is None:
        errors.append(f"{label}: requireSharedSecret_ is missing")
        return errors
    if UNSAFE_SECRET_COMPARE.search(body):
        errors.append(
            f"{label}: shared secret compared with ===/!==; "
            "use a constant-time helper"
        )
    if "timingSafeEqual_" not in body:
        errors.append(
            f"{label}: requireSharedSecret_ does not call timingSafeEqual_"
        )
    return errors


def parse_root_tokens(css: str) -> dict[str, str]:
    tokens: dict[str, str] = {}
    index = 0
    while True:
        match = re.search(r":root\s*\{", css[index:])
        if not match:
            break
        start = index + match.end() - 1
        close = _matching(css, start, "{", "}")
        body = css[start + 1 : close]
        for token in TOKEN_RE.finditer(body):
            tokens[token.group(1)] = re.sub(r"\s+", " ", token.group(2).strip())
        index = close + 1
    return tokens


def check_brand_tokens(root: Path = ROOT) -> list[str]:
    errors: list[str] = []
    source = root / "shared" / "brand.css"
    copies = (
        root / "web-app" / "brand.css",
        root / "app" / "client" / "brand.css",
    )
    styles = (
        root / "web-app" / "styles.css",
        root / "app" / "client" / "styles.css",
    )
    source_label = relpath(source, root)
    if not source.is_file():
        return [f"{source_label}: file is missing"]
    src_text = source.read_text(encoding="utf-8")
    src_tokens = parse_root_tokens(src_text)
    if not src_tokens:
        errors.append(f"{source_label}: :root tokens are missing")

    for copy in copies:
        label = relpath(copy, root)
        if not copy.is_file():
            errors.append(f"{label}: missing copy of {source_label}")
            continue
        copy_text = copy.read_text(encoding="utf-8")
        if copy_text == src_text:
            continue
        copy_tokens = parse_root_tokens(copy_text)
        diverged = [
            name
            for name in sorted(set(src_tokens) | set(copy_tokens))
            if src_tokens.get(name) != copy_tokens.get(name)
        ]
        if diverged:
            errors.append(
                f"{label}: stale copy of {source_label} ({', '.join(diverged)})"
            )
        else:
            errors.append(f"{label}: stale copy of {source_label}")

    for path in styles:
        label = relpath(path, root)
        if not path.is_file():
            errors.append(f"{label}: file is missing")
            continue
        text = path.read_text(encoding="utf-8")
        if not BRAND_IMPORT_RE.search(text):
            errors.append(f"{label}: must @import brand.css")
        leftover = parse_root_tokens(text)
        for name, value in leftover.items():
            if name in src_tokens and value != src_tokens[name]:
                errors.append(
                    f"{label}: token {name} diverges from {source_label} "
                    f"({value} vs {src_tokens[name]})"
                )
            elif name in src_tokens:
                errors.append(
                    f"{label}: token {name} is redeclared; edit {source_label}"
                )
            else:
                errors.append(f"{label}: token {name} is not in {source_label}")
    return errors


def check_repo(root: Path = ROOT) -> list[str]:
    errors: list[str] = []
    csv_dirs = (root / "template" / "csv", root / "web-app" / "data")
    config_path = root / "web-app" / "config.js"
    code_path = root / "apps-script" / "Code.gs"

    errors.extend(check_example_emails(csv_dirs, root=root))
    errors.extend(check_brand_tokens(root))

    if not config_path.is_file():
        errors.append(f"{relpath(config_path, root)}: file is missing")
    else:
        errors.extend(
            check_config_js(
                config_path.read_text(encoding="utf-8"),
                relpath(config_path, root),
            )
        )

    if not code_path.is_file():
        errors.append(f"{relpath(code_path, root)}: file is missing")
    else:
        source = code_path.read_text(encoding="utf-8")
        label = relpath(code_path, root)
        errors.extend(check_fail_closed(source, label))
        errors.extend(check_constant_time_compare(source, label))
    return errors


def main() -> int:
    errors = check_repo(ROOT)
    if errors:
        print("FAIL:")
        for item in errors:
            print(" -", item)
        return 1
    print("OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
