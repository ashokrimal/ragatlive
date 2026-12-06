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
local) and open <http://localhost:3000>. On first use the app creates the tables.
The board starts empty and only ever shows requests somebody actually posted —
there is no demo data path in the code at all.

```bash
npm test        # blood compatibility, parser, alerts, contributors, board filters
npm run typecheck
npm run build
```

## What is implemented

| Area | Status |
| --- | --- |
| Live board `/` with district / group / urgency filters, 10s live refresh | ✅ |
| Shareable status page `/r/<code>` with dynamic OpenGraph tags + live sync | ✅ |
| Post form `/request` (4 fields, units, urgency, privacy) | ✅ |
| Verified "Mark fulfilled" (last 4 digits of the contact number) | ✅ |
| Donor registration `/donor`, availability toggle, 90-day cooldown | ✅ |
| `/whatsapp` — the live bot number and the messages it understands (hidden until a number is configured) | ✅ |
| Meta webhook `GET/POST /api/webhooks/whatsapp` | ✅ |
| Rule-first trilingual parser (English, Nepali, Roman Nepali) | ✅ |
| `POST /api/cron/expire` — 24h auto-expiry + phone hiding, scheduled by `vercel.json` | ✅ |
| Donor WhatsApp alerts — compatible groups, same district, one per donor per request | ✅ (needs an approved template) |
| Abuse reports — public flagging, auto-close after 3 distinct reporters | ✅ |
| `GET /api/health` — database probe + configuration flags for monitoring | ✅ |
| Installable app (PWA) — manifest, icons, install button, offline page | ✅ |
| `/contributors` — contributors, roles and shipped features auto-fetched from GitHub | ✅ |
| Request / donor persistence | PostgreSQL (`src/lib/db.ts`) |
| Distributed rate limiting on public writes | Upstash Redis (`src/lib/rate-limit.ts`) |
| LLM fallback parser, Supabase realtime | Not wired |

### API

- `GET /api/requests` — filtered, paged list (`status`, `district`, `bloodGroup`, `urgency`, `limit` ≤ 200, `offset`); returns `total` and hides contact unless `ACTIVE`
- `POST /api/requests` — create (max 3 active per phone)
- `GET|PATCH /api/requests/[code]` — read / fulfil (verify last 4) or cancel
- `GET|POST|PATCH /api/donors` — aggregates / register / pause matching
- `GET|POST /api/cron/expire` — expire stale requests (`CRON_SECRET`)
- `GET|POST /api/webhooks/whatsapp` — Meta verification + inbound messages
- `POST /api/reports` — flag a request; `GET` lists reports for moderators
- `GET /api/health` — 200/503 health probe

### Contributors page

`/contributors` lists everyone GitHub credits with commits, and derives each
person's role and the features they shipped from the repository itself: the
contributors endpoint supplies totals and avatars, and the last 100 commits are
mapped to feature labels in `src/lib/contributors.ts`. The assembled report is
cached for an hour in the Next.js data cache, so GitHub is called at most twice
an hour; the page itself renders per request, so a failed fetch shows the
unavailable state for that visit only and is retried on the next one instead of
being cached for an hour. If GitHub is unreachable or rate-limited the page says
so and links to the GitHub contributor graph instead of failing. Set
`GITHUB_TOKEN` to raise the anonymous rate limit, and
`NEXT_PUBLIC_REPO_OWNER` / `NEXT_PUBLIC_REPO_NAME` to point a fork at its own
repository.

## Architecture

```
src/lib/db.ts            PostgreSQL persistence + 24h expiry + short codes
src/lib/alerts.ts        donor matching + one-alert-per-donor dispatch
src/lib/rate-limit.ts    Upstash Redis fixed-window limits (in-memory fallback)
src/lib/blood-logic.ts   ABO/Rh matrix, 90-day cooldown
src/lib/ai/parser.ts     rule-first intent/entity extraction (no AI cost)
src/lib/whatsapp/        bot state machine + Cloud API client
src/data/               all 77 districts, cities and referral hospitals
src/app/api/            webhook, board, status, donors, reports, health, cron
```

The parser is deterministic and free, which is the blueprint's "rule-first fast
path". It is the single extension point for an LLM fallback: any extractor that
returns `ParsedMessage` can replace it without touching the webhook or UI.
Matching decisions (compatible groups, cooldown) live in `blood-logic.ts` and are
covered by tests.

### Database

`src/lib/db.ts` is the only persistence module and talks to PostgreSQL through
`pg`. Tables follow the blueprint schema: `blood_requests`, `donors`,
`whatsapp_sessions`, `message_logs`, `donor_alerts` and `abuse_reports`. The app
creates them with `CREATE TABLE IF NOT EXISTS` on first use. No sample rows are
inserted, ever: every patient, donor and phone number in the database was posted
by a real person.

Requests expire 24 hours after they are posted, and reads never write. An
`ACTIVE` row past `expires_at` is reported as `EXPIRED` (and its contact number
hidden) at read time, so the board is correct the second a request lapses, no
matter when the sweep last ran. `GET /api/cron/expire` then stamps those rows in
one bulk `UPDATE`; `vercel.json` schedules it daily at 03:00 UTC because the
Hobby plan does not allow more frequent crons.

Set `CRON_SECRET` and Vercel sends it as a Bearer token automatically. Once a
request is no longer `ACTIVE`, its contact number is hidden from every response.

### Donor alerts

When a request is posted, `src/lib/alerts.ts` selects donors who can actually
help: same district, a compatible blood group, available, past the 90-day
cooldown, and not the requester's own number. `DONOR_ALERT_MAX` (default 25)
caps how many people one request can reach.

WhatsApp forbids free-form business-initiated messages, so alerts are sent only
as an approved template. The deployment is considered configured when
`WHATSAPP_ALERT_TEMPLATE` and the Cloud API credentials are present; until then
the dispatch sends nothing, records nothing and `/donor` says alerts are off.
The template body must take four parameters in order:

```
{{1}} blood ({{2}}) is needed at {{3}}. Live status and contact: {{4}}
```

`WHATSAPP_ALERT_TEMPLATE_LANG` selects the template language (default `en`).
Each send is claimed in `donor_alerts` first, under a unique
`(request_id, phone)` index, so a webhook retry, a double submit or two
instances handling the same post can never alert the same donor twice. Sends
run five at a time, and a failure is recorded on the row instead of failing the
request itself.

### Abuse reports

Anyone on a live request page can flag it as fake, a wrong number, a duplicate,
abusive or other, with an optional note and an optional number for follow-up.
A number — or an address, if the report is anonymous — counts once per request,
and only **three distinct reporters** close a request. Closing sets it to
`CANCELLED`, which hides the contact number and removes it from the active
board, so a fake listing stops collecting calls quickly while one person cannot
take down someone's real request. Reports are stored in `abuse_reports` and listed
for moderators at `GET /api/reports?code=R482` with
`Authorization: Bearer $REPORTS_SECRET` (or `$CRON_SECRET`); without a secret
that route returns 404.

### Health check

`GET /api/health` probes PostgreSQL with one round trip and returns `200` with
`status: "ok"`, or `503` with `status: "degraded"` and the error when the
database does not answer. It also reports booleans for the WhatsApp credentials,
the bot number, the donor-alert template and the cron secret — never their
values — so uptime monitoring can catch configuration drift.

### Installable app

`public/manifest.webmanifest` plus `public/icons/*` make RagatLive installable
from Chrome/Edge/Android (and “Add to Home Screen” on iOS), with `display:
standalone`, a red theme colour and shortcuts to `/request` and `/donor`.
`public/sw.js` is registered from `src/components/PwaInstall.tsx` in production
only; it precaches the offline page and memoises `/_next/static` assets.
Navigations are network-first and `/api/*` is never cached, because a stale
`ACTIVE`/`FULFILLED` state would be misleading. Offline navigations land on
`/offline`, which says live requests need a connection.

The pool is cached on `globalThis` so hot reloads and warm serverless instances
reuse connections; `pg` is listed in `serverExternalPackages` so Next.js does not
bundle the driver. Supabase Realtime could replace the 10-second polling in
`LiveBoard` and `RequestStatusView` without changing the page structure.

On Vercel with the Prisma Postgres integration, `DATABASE_URL_POOLED` is preferred
over the direct `DATABASE_URL` so serverless instances share the pooler; a
`prisma+postgres://` (Accelerate) URL is rejected with a clear error because
`pg` cannot speak that protocol. Direct Prisma refresh connections to
`db.prisma.io` are capped at ~10, so the per-instance pool defaults to 3
(`PGPOOL_MAX`).

### Rate limiting

`src/lib/rate-limit.ts` uses Upstash Redis (`UPSTASH_REDIS_REST_URL`,
`UPSTASH_REDIS_REST_TOKEN`) for fixed-window counters that are shared across
every serverless instance: 5 posts per number and 20 per address per 10 minutes,
5 donor registrations per number, 10 fulfil attempts per request code, 5 abuse
reports per number and 10 per address per hour, and 30 WhatsApp messages per
sender per minute. Exceeding a limit returns `429` with `Retry-After`.

Without the Upstash variables — or if the REST call fails — the limiter falls
back to a process-local window and logs once, so an outage never blocks an
emergency post.

## WhatsApp Cloud API setup

1. Create a Meta app with the WhatsApp product and a test number.
2. Set the callback URL to `https://<your-domain>/api/webhooks/whatsapp` and the
   verify token to `WHATSAPP_VERIFY_TOKEN`.
3. Add `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` to `.env.local`
   (see `.env.example`).
4. Subscribe to the `messages` field. Incoming text is parsed, posted, and replied
   to through the same handlers used on the web.
5. Set `WHATSAPP_BOT_NUMBER` to the bot's WhatsApp number (E.164). That exact
   number is the only one `/` and `/whatsapp` will ever display.

Without credentials the webhook still accepts requests and logs the reply that
would be sent, and `/whatsapp` says plainly that no number is connected instead
of showing a stand-in one.

## Privacy notes

- `contactPhone` is `null` in every API response and page once a request is no
  longer `ACTIVE`; the server also expires requests after 24 hours.
- Donor phone numbers are never returned by the donor API, and are never shown on
  the board. Alerts go out one-to-one through an approved WhatsApp template, and
  each donor receives at most one per request.
- Fulfilling a request from the web requires the last four digits of the contact
  number; from WhatsApp, it requires the requester's own WhatsApp ID.
- Abuse reports never expose the reporter's number publicly; only a moderator
  holding the report secret can read them.

## Scope and next steps

Still open from the blueprint: `docker-compose.yml` and Prisma/Drizzle migration
tooling. Schema changes are applied with idempotent DDL in `src/lib/db.ts`; move
to migrations before the schema starts to evolve. Donor alerts deliver the
single request link today; a reminder or follow-up message would need its own
approved template and a scheduled job.

MIT licensed. Designed for low-bandwidth mobile networks in Nepal.
