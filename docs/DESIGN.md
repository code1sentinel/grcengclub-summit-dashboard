# Dashboard design direction

The **official GRC Engineering Club brand guide wins**. Source: [GRCEngClub/design-system](https://github.com/GRCEngClub/design-system) `BRAND.md` and `colors_and_type.css`. If this file and the design-system repo disagree, follow the design-system repo.

## Tokens (from `colors_and_type.css`)

- Surfaces: page `#0D0D0D`, alt/panel `#1A1A1A`, cards `#2A2A2A`, borders `#3A3A3A`.
- Orange `#E8650A`; hover `#FF8533`; pressed `#C45200`; tint `rgba(232,101,10,0.10)`.
- Text `#F5F5F5`, high-emphasis / CTA labels `#FFFFFF`. Official muted `#A0A0A0` is raised to `#C4C4C4` on this dashboard (see 1080p deviations).
- Inter only, self-hosted woff2 (no Google Fonts). Weights 400–900 as specified; 500/600 for nav and labels; 700 uppercase tracked eyebrows; 800/900 for display figures.
- Radii: buttons 8px (`rounded-lg`), cards 12px (`rounded-xl`), chips/pills full.
- Cards: 12px radius, 1px `#3A3A3A` border, hover `border-color: orange/50`, **no card shadow**. CTA buttons use the official orange glow (`--shadow-cta`).
- Icons: Lucide line icons, stroke 1.5, 16–20px, orange or muted. **No circular icon wells.** Never red, green or blue.
- Chips: uppercase, bold, wide tracking, orange on orange-tint, pill radius.
- Stats: centred orange 28px/900 figure, **14px** uppercase muted label (official preview is 11px; raised for 1080p).
- Buttons: 14px/700, white on orange, 8px radius, orange glow on rest and hover.
- Name is always exactly "GRC Engineering Club".
- Nav mark: `app/client/public/logo.jpeg` at 40px with an 8px mask, plus the text wordmark. Same file is the favicon. Do not hotlink the design-system repo.
- Event title is a text lockup (Inter only, no image files). Compare with `?lockup=a|b|c` until the owner picks one. Default is **A**.
  - **A** (default) — orange uppercase tracked eyebrow `SUMMIT 2027` over Inter 600 white lowercase `anti checkbox` (`letter-spacing: -0.02em`), then the date/location row.
  - **B** — one-line wordmark: `anti checkbox` in white and `summit` in `#E8650A`, Inter 700, same size, baseline-aligned.
  - **C** — B plus a Lucide `square-x` in orange at cap height, a crossed-checkbox nod to the name. No icon well.
- The neon brand mark is cover-only and is not repeated on this dashboard (it is the same 1024px file as `logo.jpeg` today, and a second copy would sit on the KPI row).

## Layout references (Mobbin)

Screens are in `docs/design-refs/`. We adapt the layouts, not their branding.
- Event header, KPI row, period switcher, area chart: [Posh event dashboard](https://mobbin.com/screens/a7794638-cfff-4d0f-bbf1-46021017dd19)
- Capacity bars and ticket-mix donut: [Sweatpals event RSVPs](https://mobbin.com/screens/559f92b3-65d0-4fdb-acfc-effa56737ae6)
- Spacious KPI cards, overview chart, breakdown rows: [Vimeo dashboard](https://mobbin.com/screens/ef933123-2867-4884-b38f-d3794c25d815)
- KPI deltas and realtime rail: [Amplitude home](https://mobbin.com/screens/344eff63-ec06-419c-ae75-246c625357fe)
- Stat strip above the chart, top-N tables: [Featurebase analytics](https://mobbin.com/screens/368b2a57-0906-4e2f-b894-682cb11187cb)

Older refs kept for pipelines and simulated feedback:
- [Homerun pipeline](https://mobbin.com/screens/80dfe542-7c1b-4303-a449-b4f465d615fe)
- [Meetup event feedback](https://mobbin.com/screens/62376184-1b30-4a56-b5da-43b053304fc4)

## 1080p readability (this dashboard)

The organiser page is mainly **screen-shared at 1920×1080**. Where an official pattern fights that, pick legibility and record it here.

| Official pattern | This dashboard | Why |
| --- | --- | --- |
| Muted text `#A0A0A0` | `#C4C4C4` (`--fg-3`) | ~7.9:1 on card `#2A2A2A` so captions stay AA and readable on a share |
| Orange eyebrows, chips, secondary figures | Orange only for **headline KPI numbers**, the **CTA**, and **attention** (overdue, open risks, unfilled agenda) | Too much orange on a dense ops board; secondary figures are white / `#F5F5F5` |
| Stat labels 11px | Body and captions **≥ 14px**, axis labels **≥ 12px** | 11px dies on a 1080p share |
| Featurebase Registered / Last 7 days / Spots strip above the chart | Removed | Duplicated the KPI row; chart has a dashed **Target** line instead |
| Inter 300 merch lockup, small grey `summit` | Temporary `?lockup=` `a` / `b` / `c` (default **A**: orange `SUMMIT 2027` eyebrow over Inter 600 `anti checkbox`) | Light stacked title read as unfinished on a 1080p share |
| Full pipeline columns, horizontal scroll | All columns visible at 1440 and 1080p; **3 cards + “+N more”**; Declined / Withdrawn narrower and muted | Screen-share must show the whole board |
| Featurebase fill-behind-label budget rows | Thin **7px** bars, label left, amount right in tabular figures | Labels inside bars fail at 1080p |

## How the Node app applies this (`app/client/`)

- Tokens live in `app/client/styles.css` under the official `--grc-*` names.
- KPI strip uses the official stat pattern (orange figure, uppercase label) inside official cards, with short one-line captions (`+0 this week`).
- Overview: Posh 7d / 30d / All chart with a dashed target line on the cumulative view, Amplitude realtime rail with a Sweatpals ticket-mix donut. No duplicate registration strip.
- Lower blocks (Capacity, Agenda, Pipelines, Feedback, Budget) are collapsible on a 390px viewport; Capacity and Agenda start open.
- Screenshots: `docs/screenshot-neon.png` and `docs/screenshots/` (`after-desktop.png` 1440, `after-1080p.png` 1920×1080 viewport, `after-mobile.png` 390).
