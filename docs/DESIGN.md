# Dashboard design direction

## Brand: GRC Engineering Club
This summit is a GRC Engineering Club event, so it uses the Club brand (source: `grc-designsystem/BRAND.md`, `colors_and_type.css`).
- Surfaces: page `#0D0D0D`, panels `#1A1A1A`, cards `#2A2A2A` (12px radius, 1px `#3A3A3A` border, no shadow).
- Orange `#E8650A` for accents and CTAs; hover `#FF8533`, pressed `#C45200`, tint `rgba(232,101,10,0.10)` for chips and icon wells.
- Text `#F5F5F5`, muted `#A0A0A0`.
- Inter only (self-hosted woff2, no Google Fonts). Eyebrows: Inter 700 UPPERCASE, wide tracking, orange. Headlines: Inter 800/900, Title Case.
- No emoji. Lucide line icons in orange-tint circular wells. Buttons: 8px radius.
- Name is always exactly "GRC Engineering Club".

## Layout references (Mobbin)
Screens are in `docs/design-refs/`. We adapt the layouts, not their branding.
- KPI strip and capacity bars: [Sweatpals event analytics](https://mobbin.com/screens/6f0e80ad-7587-43f0-a41a-07ecb1318059)
- KPI cards with deltas and trend: [Cal.com insights](https://mobbin.com/screens/5e5665a7-28a1-4ed3-b5f1-2d6e32baddcf)
- Registration area chart: Posh overview (`design-refs/posh-overview.webp`)
- Speaker and sponsor pipeline kanban: [Homerun pipeline](https://mobbin.com/screens/80dfe542-7c1b-4303-a449-b4f465d615fe)
- Post-event feedback breakdown: [Meetup event feedback](https://mobbin.com/screens/62376184-1b30-4a56-b5da-43b053304fc4)

## How the Node app applies this (`app/client/`)
- Tokens are in `app/client/styles.css`. Inter woff2 files are copied from the design system into `app/client/public/fonts/`, with no Google Fonts.
- Icons are the `lucide` package, bundled by Vite and shown in orange-tint circular wells. Per the brand, icons never use red, green or blue, so deltas use orange chips with trend arrows.
- Event header: Sweatpals, with days to event and the main action.
- KPI strip: Cal.com cards with value, target, progress and a delta line.
- Registration capacity and agenda slots: Sweatpals capacity and check-in bars.
- Registrations over time: Posh area chart in orange.
- Speaker and sponsor pipelines: Homerun kanban with tabs.
- Post-event feedback: Meetup, with a big score and stars, attendance, and per-session bars (labelled Simulated).
- The logo is not used. It's a trademark file and needs Andre's go-ahead. The wordmark is text: "GRC Engineering **Club**".
- Screenshot: `docs/screenshot-neon.png`.
