# RagatLive

**Zero-login emergency blood coordination for Nepal.** Post a request from the web or
WhatsApp, share one live status link, and close it the moment blood is arranged —
the page flips to `FULFILLED` and the family's phone number disappears.

Built from the RagatLive blueprint (Next.js App Router + Tailwind, Nepal-wide
district data, ABO/Rh compatibility, 90-day donor cooldown, WhatsApp sync).

## Run locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The first request seeds a local data store at
`.data/db.json` with sample requests and donors — no database server required.

```bash
npm test        # blood compatibility + trilingual parser (23 cases)
npm run typecheck
npm run build
```

## What is implemented

| Area | Status |
| --- | --- |
| Live board `/` with district / group / urgency filters, 10s live refresh | ✅ |
| Shareable status page `/r/R482` with dynamic OpenGraph tags + live sync | ✅ |
| Post form `/request` (4 fields, units, urgency, privacy) | ✅ |
| Verified "Mark fulfilled" (last 4 digits of the contact number) | ✅ |
| Donor registration `/donor`, availability toggle, 90-day cooldown | ✅ |
| WhatsApp bot simulator `/whatsapp` (create / DONE / donor / status) | ✅ |
| Meta webhook `GET/POST /api/webhooks/whatsapp` | ✅ |
| Rule-first trilingual parser (English, Nepali, Roman Nepali) | ✅ |
| `POST /api/cron/expire` — 24h auto-expiry + phone hiding | ✅ |
| Request / donor persistence | JSON file store (`src/lib/db.ts`) |
| LLM fallback parser, Supabase realtime, donor alert broadcast | Not wired (see below) |

### API

- `GET /api/requests` — filtered list, contact only for `ACTIVE`
- `POST /api/requests` — create (max 3 active per phone)
- `GET|PATCH /api/requests/[code]` — read / fulfil (verify last 4) or cancel
- `GET|POST|PATCH /api/donors` — aggregates / register / pause alerts
- `GET|POST /api/cron/expire` — expire stale requests (`CRON_SECRET` optional)
- `GET|POST /api/webhooks/whatsapp` — Meta verification + inbound messages
- `POST /api/whatsapp/simulate` — same handler, no credentials, for the demo chat

## Architecture

```
src/lib/db.ts            JSON persistence + 24h expiry + short codes
src/lib/blood-logic.ts   ABO/Rh matrix, 90-day cooldown
src/lib/ai/parser.ts     rule-first intent/entity extraction (no AI cost)
src/lib/whatsapp/        bot state machine + Cloud API client
src/data/               all 77 districts, cities, referral hospitals, seed data
src/app/api/            webhook, board, status, donors, cron
```

The parser is deterministic and free, which is the blueprint's "rule-first fast
path". It is the single extension point for an LLM fallback: any extractor that
returns `ParsedMessage` can replace it without touching the webhook or UI.
Matching decisions (compatible groups, cooldown) live in `blood-logic.ts` and are
covered by tests.

### Swapping the store for PostgreSQL/Supabase

`src/lib/db.ts` is the only persistence module. Replace its functions with Prisma
or Drizzle calls using the schema in the blueprint (`blood_requests`, `donors`,
`whatsapp_sessions`); route handlers and the bot use that interface only.
Supabase Realtime can replace the 10-second polling in `LiveBoard` and
`RequestStatusView` without changing the page structure.

> **Serverless note:** the JSON store is written under the project directory, so on
> Vercel it is read-only and per-instance. Hosted deployments should wire the
> Postgres/Supabase store first — the UI works, but posted requests will not persist
> across instances.

## WhatsApp Cloud API setup

1. Create a Meta app with the WhatsApp product and a test number.
2. Set the callback URL to `https://<your-domain>/api/webhooks/whatsapp` and the
   verify token to `WHATSAPP_VERIFY_TOKEN`.
3. Add `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` to `.env.local`
   (see `.env.example`).
4. Subscribe to the `messages` field. Incoming text is parsed, posted, and replied
   to through the same handlers the demo page uses.

Without credentials the webhook still accepts requests and logs the reply that
would be sent; the `/whatsapp` demo remains fully functional.

## Privacy notes

- `contactPhone` is `null` in every API response and page once a request is no
  longer `ACTIVE`; the server also expires requests after 24 hours.
- Donor phone numbers are never returned by the donor API, and are never shown on
  the board. Donors only receive alerts for their own district and compatible
  groups.
- Fulfilling a request from the web requires the last four digits of the contact
  number; from WhatsApp, it requires the requester's own WhatsApp ID.

## Scope and next steps

Phase 4 items still open from the blueprint: rate limiting backed by Redis,
scheduled donor-alert broadcasts through approved WhatsApp templates, and
`docker-compose.yml` / Prisma migration tooling. The demo uses a file-backed store
that is intentionally simple; it is not suitable for multi-instance production.

MIT licensed. Designed for low-bandwidth mobile networks in Nepal.
