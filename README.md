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

Point `DATABASE_URL` at any PostgreSQL instance (Neon, Supabase, Vercel Postgres or
local) and open <http://localhost:3000>. On first use the app creates the tables and
seeds sample requests and donors if the database is empty.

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
| Request / donor persistence | PostgreSQL (`src/lib/db.ts`) |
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
src/lib/db.ts            PostgreSQL persistence + 24h expiry + short codes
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

### Database

`src/lib/db.ts` is the only persistence module and talks to PostgreSQL through
`pg`. Tables follow the blueprint schema: `blood_requests`, `donors`,
`whatsapp_sessions` and `message_logs`. The app creates them with
`CREATE TABLE IF NOT EXISTS` on first use, and seeds the demo data only when both
`blood_requests` and `donors` are empty (guarded by an advisory lock, so two
cold-starting instances cannot double-seed).

Requests expire 24 hours after they are posted: every read runs an
`UPDATE … SET status = 'EXPIRED' WHERE status = 'ACTIVE' AND expires_at <= now()`,
and `GET /api/cron/expire` does the same sweep on a schedule. Once a request is no
longer `ACTIVE`, its contact number is hidden from every response.

The pool is cached on `globalThis` so hot reloads and warm serverless instances
reuse connections; `pg` is listed in `serverExternalPackages` so Next.js does not
bundle the driver. Supabase Realtime could replace the 10-second polling in
`LiveBoard` and `RequestStatusView` without changing the page structure.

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
`docker-compose.yml` / Prisma migration tooling. Schema changes are applied with
idempotent DDL in `src/lib/db.ts`; move to Prisma or Drizzle migrations before the
schema starts to evolve.

MIT licensed. Designed for low-bandwidth mobile networks in Nepal.
