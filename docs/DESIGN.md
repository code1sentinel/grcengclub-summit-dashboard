# Dashboard design direction

## Brand: GRC Engineering Club
This summit is a GRC Engineering Club event, so it uses the Club brand (source: `grc-designsystem/BRAND.md`, `colors_and_type.css`).
- Surfaces: page `#0D0D0D`, panels `#1A1A1A`, cards `#2A2A2A` (12px radius, 1px `#3A3A3A` border, no shadow).
- Orange `#E8650A` for accents and CTAs; hover `#FF8533`, pressed `#C45200`, tint `rgba(232,101,10,0.10)` for chips and icon wells.
- CTA label colour is near-black `#0D0D0D` on orange (WCAG AA). White on `#E8650A` is only ~3.3:1 and fails AA for button text.
- Text `#F5F5F5`, muted `#A0A0A0`.
- Inter only (self-hosted woff2, no Google Fonts), including weight 300 for the summit lockup. Eyebrows: Inter 700 UPPERCASE, wide tracking, orange. Headlines: Inter 800/900, Title Case, except the event lockup.
- No emoji. Lucide line icons in orange-tint circular wells. Buttons: 8px radius.
- Focus rings: 2px `#FF8533` offset 2px (`:focus-visible` only).
- Name is always exactly "GRC Engineering Club".
- Nav mark: `app/client/public/logo.jpeg` at 40px with an 8px (`rounded-lg`) mask, plus the text wordmark. Same file is the favicon. Do not hotlink the design-system repo.
- The event title is a text lockup, not a graphic: Inter 300 lowercase `anti checkbox`, then `summit`, then the date and location already in the app.
- The neon brand mark (`brand-mark-orange.jpg`) is the same 1024px asset as `logo.jpeg` in the design system today. BRAND.md limits it to covers. This dashboard does not repeat it as a hero, because a second copy would sit on the KPI row and fail 1080p screen-share.

## Layout references (Mobbin)
Screens are in `docs/design-refs/`. We adapt the layouts, not their branding.
- Event header, KPI row, period switcher, area chart: [Posh event dashboard](https://mobbin.com/screens/a7794638-cfff-4d0f-bbf1-46021017dd19) (`design-refs/posh-event.jpg`)
- Capacity bars and ticket-mix donut: [Sweatpals event RSVPs](https://mobbin.com/screens/559f92b3-65d0-4fdb-acfc-effa56737ae6) (`design-refs/sweatpals.jpg`)
- Spacious KPI cards, overview chart, breakdown rows: [Vimeo dashboard](https://mobbin.com/screens/ef933123-2867-4884-b38f-d3794c25d815) (`design-refs/vimeo.jpg`)
- KPI deltas and realtime rail: [Amplitude home](https://mobbin.com/screens/344eff63-ec06-419c-ae75-246c625357fe) (`design-refs/amplitude.jpg`)
- Stat strip above the chart, top-N tables: [Featurebase analytics](https://mobbin.com/screens/368b2a57-0906-4e2f-b894-682cb11187cb) (`design-refs/featurebase.jpg`)

Older refs kept for pipelines and simulated feedback (not the primary dashboard shell):
- Speaker and sponsor pipeline kanban: [Homerun pipeline](https://mobbin.com/screens/80dfe542-7c1b-4303-a449-b4f465d615fe)
- Post-event score block: [Meetup event feedback](https://mobbin.com/screens/62376184-1b30-4a56-b5da-43b053304fc4)

## How the Node app applies this (`app/client/`)
- Tokens are in `app/client/styles.css`. Inter woff2 files are copied from the design system into `app/client/public/fonts/`, with no Google Fonts.
- Icons are the `lucide` package, bundled by Vite and shown in orange-tint circular wells. Per the brand, icons never use red, green or blue, so deltas use orange chips with trend arrows.
- Event header: anti checkbox summit lockup (Inter 300, lowercase) with date, location, days to event and the primary action. Not a heavy card.
- KPI strip: Vimeo cards with Amplitude delta chips, value, target and a thin solid progress mark.
- Overview: Featurebase stat strip, Posh 7d / 30d / All switcher and orange area chart, Amplitude realtime rail with a Sweatpals ticket-mix donut.
- Registration capacity and agenda slots: Vimeo / Sweatpals labelled progress rows.
- Speaker and sponsor pipelines: Homerun kanban with tabs.
- Post-event feedback and budget: Meetup score pair plus Featurebase top-N tables (labelled Simulated on feedback).
- Screenshot: `docs/screenshot-neon.png`.
