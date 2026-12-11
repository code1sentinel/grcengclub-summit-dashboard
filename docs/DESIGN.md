# Dashboard design direction

The **official GRC Engineering Club brand guide wins**. Source: [GRCEngClub/design-system](https://github.com/GRCEngClub/design-system) `BRAND.md` and `colors_and_type.css`. If this file and the design-system repo disagree, follow the design-system repo.

## Tokens

Do not restate hex values here. Colours, type, spacing, radii, CTA glow, the lockup, the 40px nav mark, and the KPI figure/label pattern live in **`shared/brand.css`**. That is the only source.

Both apps import a generated copy next to their own stylesheet:

- `web-app/brand.css` (GitHub Pages; no build — the copy is committed)
- `app/client/brand.css` (Neon Vite app)

After you edit `shared/brand.css`, run:

```bash
python3 scripts/sync_brand.py
```

CI fails if a copy is stale or if either `styles.css` redeclares a token with a different value.

App-specific layout (programme tables, sticky register bar, neon pipelines) stays in each `styles.css`. 390px rules differ on purpose: Pages is the attendee site, the Neon app is the organiser board.

## 1080p readability (this dashboard)

The organiser page is mainly **screen-shared at 1920×1080**. Where an official pattern fights that, pick legibility and record it here. The exceptions are already encoded in `shared/brand.css` (`--grc-text-muted-readable`, `--fg-3`, 14px KPI labels).

| Official pattern | This dashboard | Why |
| --- | --- | --- |
| Muted text `#A0A0A0` | `--grc-text-muted-readable` / `--fg-3` | Captions stay AA and readable on a share |
| Orange eyebrows, chips, secondary figures | Orange only for **headline KPI numbers**, the **CTA**, and **attention** (overdue, open risks, unfilled agenda) | Too much orange on a dense ops board; secondary figures use `--fg-1` / `--fg-2` |
| Stat labels 11px | Body and captions **≥ 14px**, axis labels **≥ 12px** | 11px dies on a 1080p share |
| Featurebase Registered / Last 7 days / Spots strip above the chart | Removed | Duplicated the KPI row; chart has a dashed **Target** line instead |
| Inter 300 merch lockup, small grey `summit` | One-line Inter 700 wordmark: orange Lucide `square-x` + white `anti checkbox` + orange `summit` | Light stacked title read as unfinished on a 1080p share |
| Full pipeline columns, horizontal scroll | All columns visible at 1440 and 1080p; **3 cards + “+N more”**; Declined / Withdrawn narrower and muted | Screen-share must show the whole board |
| Featurebase fill-behind-label budget rows | Thin **7px** bars, label left, amount right in tabular figures | Labels inside bars fail at 1080p |

Other official rules that still apply (see the design-system repo, not a second token list): Inter self-hosted, no Google Fonts; Lucide 16–20px stroke 1.5, no icon wells; cards 12px radius, 1px border, hover orange/50, no card shadow; CTA is white on orange with `--shadow-cta`; name is always exactly "GRC Engineering Club".

## Layout references (Mobbin)

Screens are in `docs/design-refs/` on the Neon history. We adapt the layouts, not their branding.

- Event header, KPI row, period switcher, area chart: [Posh event dashboard](https://mobbin.com/screens/a7794638-cfff-4d0f-bbf1-46021017dd19)
- Capacity bars and ticket-mix donut: [Sweatpals event RSVPs](https://mobbin.com/screens/559f92b3-65d0-4fdb-acfc-effa56737ae6)
- Spacious KPI cards, overview chart, breakdown rows: [Vimeo dashboard](https://mobbin.com/screens/ef933123-2867-4884-b38f-d3794c25d815)
- KPI deltas and realtime rail: [Amplitude home](https://mobbin.com/screens/344eff63-ec06-419c-ae75-246c625357fe)
- Stat strip above the chart, top-N tables: [Featurebase analytics](https://mobbin.com/screens/368b2a57-0906-4e2f-b894-682cb11187cb)

## How each app applies this

- **GitHub Pages (`web-app/`):** attendee `#public` and organiser `#admin`. Tokens from `brand.css`. Public hero, programme, and the 390px sticky Register bar are Pages-only.
- **Neon app (`app/client/`):** organiser board. Same `brand.css`. KPI strip is five columns; Capacity / Agenda / Pipelines / Feedback / Budget fold on a 390px viewport.
