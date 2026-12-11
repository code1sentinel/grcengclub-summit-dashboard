#!/usr/bin/env python3
"""Copy shared/brand.css into web-app/ and app/client/."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def sync_brand(root: Path = ROOT) -> list[Path]:
    text = (root / "shared" / "brand.css").read_text(encoding="utf-8")
    written: list[Path] = []
    for dest in (
        root / "web-app" / "brand.css",
        root / "app" / "client" / "brand.css",
    ):
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(text, encoding="utf-8")
        written.append(dest)
    return written


def main() -> int:
    for path in sync_brand():
        try:
            shown = path.resolve().relative_to(ROOT.resolve()).as_posix()
        except ValueError:
            shown = str(path)
        print(shown)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
