# ADR 0001: Neon Postgres and Realtime for the optional Node app

- Status: Proposed (needs Andre's approval before merge)
- Date: 2026-11-23
- Deciders: Andre (owner), Grace (event lead)

## Context

The summit dashboard kit treats the Google Sheet as the single source of truth, with Looker Studio, a static web page and a weekly Slack summary on top. Andre asked for an extra path: the same dashboard as a Node app on Neon, with live updates when a registration arrives.

Repo rule: no new outbound calls without a decision record. This is that record.

## Decision

Add a Node app under `app/` that uses two Neon services on project `muddy-water-85297353` (org `org-ancient-bar-08703416`, branch `production`, region `aws-us-east-1`, Postgres 18):

1. **Neon Postgres** for the dashboard tables (config, registrations, speakers, agenda, sponsors, budget lines, tasks, milestones, risks, feedback). The schema is in `app/db/migrations/`. The seed loads only the EXAMPLE rows from `template/csv/`.
2. **Neon Realtime** (beta) so the browser gets registration changes without polling. The server seals one fixed query (`id, registered_date, status, ticket_type` from `registrations`, with no names or emails) and gives the browser a short-lived capability. The Realtime secret stays on the server.

### Outbound calls this adds

| From | To | Why |
| --- | --- | --- |
| Node server, migrate and seed scripts | `*.c-16.us-east-1.aws.neon.tech` (WebSocket on 443, via `@neondatabase/serverless`) | Postgres queries |
| Browser | `ep-…rt.c-16.us-east-1.aws.neon.tech` (WebSocket on 443) | Realtime subscription |
| Test scripts only | Same Realtime host | End-to-end realtime test |

Nothing else. No analytics, no font CDN (Inter is self-hosted), no icon CDN (Lucide is bundled), and no AI services.

## Consequences

- The Sheet, Apps Script, Looker Studio and `web-app/` are unchanged. This app is an extra path, not a replacement. Today the database is seeded from the CSVs; syncing it from the live Sheet is a later decision.
- Enabling Realtime turned on logical replication for the whole Neon project. That can't be turned off.
- Realtime is in beta, and its API may change (`@neon/realtime` 0.2.x).
- The free plan suspends compute when idle, so the first request after a pause is slower.
- The app has **no login** and binds to `127.0.0.1` only. Before it is hosted anywhere, or before real attendee data goes into the database, it needs authentication and a decision on who may see what. The `/api/registrations/example` demo endpoint must be removed or protected at the same time.
- Secrets live only in `.env.local`, which is gitignored. `.env.example` lists the names.
- We use the serverless driver (WebSocket on 443) rather than `pg` on port 5432, because some networks, including the build box, block 5432. It speaks the same Pool API.

## Alternatives considered

- **Keep the Sheet only.** It's the simplest option and remains the default. It has no live updates beyond a manual refresh.
- **Supabase.** It's comparable, but the Free plan gives two projects, and Andre picked Neon.
- **Polling the Sheet's published CSV.** It needs no new service, but it requires publishing to the web, which the privacy rules rule out for registrations.
