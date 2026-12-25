# Developer guide

This page is for people who run, change, test or deploy RagatLive. If you only
want to use the site, read [README.md](README.md) instead.

Start with:

- [CONTRIBUTING.md](CONTRIBUTING.md) — workflow, conventions and checks.
- [docs/team.md](docs/team.md) — roles and how to join.
- [docs/](docs/README.md) — language, feature and reference guides.
- [ACCESSIBILITY.md](ACCESSIBILITY.md) — target, support and known gaps.
- [Issues](https://github.com/ashokrimal/ragatlive/issues) — bugs, ideas and
  every known limitation.

> The project is in development. Read the
> [limitations page](https://ragatlive.vercel.app/limitations) and the
> production-readiness checklist before you deploy it for real use.

## Getting started

### Prerequisites

- Node.js 22 (see `.nvmrc`) and npm
- A PostgreSQL database (optional locally, required in production)
- *(Optional)* An Upstash Redis database for shared rate limiting
- *(Optional)* Meta WhatsApp, Telegram and Discord credentials for the bots

### Run locally

```bash
git clone https://github.com/ashokrimal/ragatlive.git
cd ragatlive
npm ci
cp .env.example .env.local
# Open .env.local and fill in the values you need
npm run dev
```

Open <http://localhost:3000>. Without a database the app uses an in-memory store,
so data disappears when the process restarts. That is fine for local work only.
Production refuses to use the memory store and reports the database as down.

## Environment variables

`.env.example` lists every variable the project reads. In general:

| Area | What to configure |
| --- | --- |
| Database | `DATABASE_URL_POOLED` (preferred) or `DATABASE_URL` |
| Rate limiting | `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` |
| WhatsApp | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_BOT_NUMBER` (the real public number, digits only, e.g. `9779800000000`; test numbers in the `+1 555` range are rejected and the channel stays hidden) |
| WhatsApp alerts | `WHATSAPP_ALERT_TEMPLATE` and `WHATSAPP_ALERT_TEMPLATE_LANG` |
| Predictive alerts | `WHATSAPP_PREDICTIVE_TEMPLATE`, `WHATSAPP_PREDICTIVE_TEMPLATE_LANG`, `PREDICTIVE_ALERT_MAX_PER_FORECAST`, `PREDICTIVE_ALERT_MIN_INTERVAL_DAYS`, `PREDICTIVE_ALERT_MAX_PER_WINDOW` |
| Re-engagement reminders | `WHATSAPP_REENGAGEMENT_TEMPLATE`, `WHATSAPP_REENGAGEMENT_TEMPLATE_LANG`, `REENGAGEMENT_MAX_PER_RUN` |
| Renewal reminders | `WHATSAPP_RENEWAL_TEMPLATE` and `WHATSAPP_RENEWAL_TEMPLATE_LANG` |
| Telegram | `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` |
| Discord | `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID` |
| Cron and admin | `CRON_SECRET`, `REPORTS_SECRET` |
| Escalation | `COORDINATOR_WEBHOOK_URL` or `SLACK_WEBHOOK_URL` (optional; receives a message when a request has no donor offer after its urgency time limit) |
| Email | `RESEND_API_KEY`, `EMAIL_FROM` |
| SMS OTP | `SMS_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` |
| Contributors page | `GITHUB_TOKEN` (optional, avoids API rate limits) |
| Site URL | `NEXT_PUBLIC_SITE_URL` (used by page metadata, sitemap, robots and share links; default `https://ragatlive.vercel.app`) |
| Country pack | `NEXT_PUBLIC_COUNTRY_CODE` (default `np`; see `docs/adding-a-country.md`) |

### Free verification channels

- **Resend (email codes).** Create a free Resend account, verify your own email
  address, then set `RESEND_API_KEY` and
  `EMAIL_FROM="RagatLive <onboarding@resend.dev>"`. The free plan allows 100
  emails a day and 3,000 a month. Without a domain, Resend test mode delivers
  only to the account owner's address. Add a domain later to reach donors.
- **Twilio (phone codes).** A trial account comes with free credit. Trial mode
  only sends to numbers you verify in the Twilio console. For public traffic you
  must upgrade the account.
- No provider sends unlimited free SMS to Nepal. The email code path is the free
  route; the phone code path needs credit or a local Nepali gateway.

`WHATSAPP_APP_SECRET` is the app secret from Meta (App settings → Basic), not the
webhook verify token. Until it is set, `POST /api/webhooks/whatsapp` answers
`503` instead of trusting an unverified caller. A delivery whose
`X-Hub-Signature-256` does not match is rejected with `401`.

For the full Meta, token and webhook walkthrough, see
[docs/whatsapp-setup.md](docs/whatsapp-setup.md).

### Telegram bot

The same bot brain answers on Telegram through `@RagatLiveBot`. Two variables
are needed, and the endpoint fails closed without the second one:

- `TELEGRAM_BOT_TOKEN` — the token from BotFather. Keep it secret.
- `TELEGRAM_WEBHOOK_SECRET` — a long random string
  (`openssl rand -hex 32`) that Telegram echoes on every delivery.

Point the bot at the deployment:

```bash
TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... \
  NEXT_PUBLIC_SITE_URL=https://your-deployment.example npm run telegram:webhook
```

Telegram delivers only over HTTPS. Commands work with or without a slash:
`/start`, `/help`, `need …`, `status`, `done`, `/donor …`, `/link RL-XXXXXX`,
`/schedule …`, `pause`, `available`, `donated`, `/public on|off`,
`/platform telegram`, `/board [district]`, `/support`, `/contributors`,
`/contribute`, `/site`, plus the free-text Nepali, Roman Nepali and English
messages. The Telegram command menu is `TELEGRAM_COMMANDS` in
`src/features/telegram/commands.ts`; `npm run telegram:webhook` sends it to
Telegram together with the bot description.

In a group, Telegram privacy mode ignores ordinary chatter and answers only
public slash commands (`/start`, `/help`, `/board`, `/support`, `/contributors`,
`/contribute`, `/site`, `/id`). Private flows (posting a request, registering
or linking a donor, verification, shared contacts) are refused with a hint to
message the bot privately. Turn on BotFather's privacy mode for the bot so
Telegram sends it only commands and mentions.

### Discord bot

`npm run discord:commands` registers the slash commands from
`DISCORD_COMMANDS` in `src/features/discord/interactions.ts`: `/help`, `/need`,
`/status`, `/done`, `/donor`, `/link`, `/schedule`, `/available`, `/pause`,
`/donated`, `/public`, `/platform`, `/board`, `/support`, `/contributors`,
`/contribute` and `/site`. The deployment must also have the Discord variables
above. See issue #89 for the current status.

The website questions (`/board`, `/support`, `/contributors`, `/contribute`,
`/site`) are answered by `src/features/site-commands.ts`, the same module the
Telegram and WhatsApp bots use, so every channel gives the same reply and the
same links.

The slash commands and the interactions endpoint need no other host: Discord
posts to `/api/webhooks/discord` on the same deployment as the web app.

In a server, every reply is ephemeral: only the person who ran the command
sees it. This keeps phone numbers, request codes and account details out of
the public channel. Direct messages get normal replies.

### Run the bot setup on each push

`.github/workflows/bot-commands.yml` runs both setup commands on every push to
`main`, and on demand from the Actions tab. Add these repository secrets under
Settings → Secrets and variables → Actions:

- `DISCORD_BOT_TOKEN` and `DISCORD_APPLICATION_ID` — the Discord bot token and
  application id.
- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` — the BotFather token and the
  webhook secret (at least 16 characters).
- Optional: `DISCORD_GUILD_ID` to register in one server at once, and the
  `SITE_URL` variable to point the webhook somewhere other than
  `https://ragatlive.vercel.app`.

The job stops with a clear error when a required secret is missing. It never
prints a token value.

#### Optional presence worker

`npm run discord:presence` keeps the bot's activity text live. It opens a
gateway WebSocket with `DISCORD_BOT_TOKEN` and sets an activity such as
“Watching ragatlive.vercel.app · /help”. Set `DISCORD_PRESENCE_TEXT` to change
the text.

This worker needs a host that keeps a process running. Vercel functions cannot
hold a gateway link, so it is optional and separate from the app. A bot can set
an activity name only; Discord does not allow bots to set Rich Presence images.
Free host options, a Dockerfile and a systemd unit are in
[deploy/discord-presence](deploy/discord-presence/README.md).

## Useful commands

```bash
npm run dev        # start the development server
npm run build      # create a production build
npm run start      # run the production build
npm run typegen    # generate Next.js route types (next-env.d.ts)
npm run typecheck  # type-check the project
npm test           # run the unit and jsdom tests
npm run telegram:webhook   # register the Telegram webhook
npm run discord:commands   # register Discord slash commands
```

## Architecture

```mermaid
flowchart TB
    U[Users and Donors]

    subgraph Interfaces
        W[Next.js web application]
        WA[WhatsApp Cloud API]
        TG[Telegram]
        DC[Discord]
    end

    subgraph Backend
        API[Next.js API routes]
        BL[Business logic]
        PARSER[Message parser]
        ALERT[Donor alert service]
    end

    subgraph Storage
        DB[(PostgreSQL)]
        REDIS[(Upstash Redis)]
    end

    EXT[GitHub API]
    META[Meta WhatsApp API]

    U --> W
    U --> WA
    U --> TG
    U --> DC
    W --> API
    WA --> PARSER
    TG --> PARSER
    DC --> PARSER
    PARSER --> API
    API --> BL
    BL --> DB
    BL --> REDIS
    BL --> ALERT
    ALERT --> META
    W --> EXT
```

### Directory overview

```text
ragatlive/
├── public/                 # icons, manifest, service worker, images
├── src/assets/images/      # WebP hero illustrations, each under 150 KB
├── src/
│   ├── app/                # pages and API routes
│   ├── components/         # shared client and server components
│   ├── data/               # districts, cities and hospitals
│   ├── features/           # WhatsApp, Telegram and Discord transports and parsers
│   ├── server/             # database, repositories, alerts, auth, retention
│   └── shared/             # i18n, blood logic and shared rules
├── docs/                   # technical reference
├── tests/                  # unit and database-backed tests
├── migrations/             # versioned SQL
├── .github/                # CI, Dependabot, issue and pull request templates
├── docker-compose.yml      # local PostgreSQL for the DB-backed tests
├── vercel.json             # cron schedule
└── package.json
```

This is a conceptual overview, not an exhaustive listing.

### Core modules

| File / directory | Responsibility |
| --- | --- |
| `src/server/db/` | Database client, one repository per table, request expiry |
| `migrations/` | Versioned SQL, kept in sync with the runtime schema |
| `src/shared/blood-logic.ts` | Blood compatibility and donation cooldown rules |
| `src/server/alerts/` | Donor matching and notification dispatch |
| `src/server/rate-limit.ts` | Public API rate limiting |
| `src/features/whatsapp/parser/` | Rule-based multilingual message parsing |
| `src/features/whatsapp/` | WhatsApp state and Cloud API integration |
| `src/features/telegram/` | Telegram webhook, replies and inline buttons |
| `src/features/discord/` | Discord interactions |
| `src/shared/contributors.ts` | GitHub contributor data and feature attribution |
| `src/shared/offline-board.ts` | Offline board cache and retried request queue |
| `src/data/` | Nepal district, city and hospital data |
| `src/app/api/` | Backend API endpoints |
| `src/components/` | Reusable interface components |

## Where to contribute

| Area | Where to work | Examples |
| --- | --- | --- |
| Frontend | `src/app/`, `src/components/` | Pages, forms, responsive layouts |
| Request system | `src/app/api/requests/` | Request workflows and validation |
| Donor system | `src/app/api/donors/` | Registration and availability |
| Blood rules | `src/shared/blood-logic.ts` | Compatibility and tests |
| Alerts | `src/server/alerts/` | Matching and delivery |
| WhatsApp | `src/features/whatsapp/` | Bot commands and parsing |
| Telegram | `src/features/telegram/` | Commands and replies |
| Discord | `src/features/discord/` | Slash commands |
| Languages | `src/shared/i18n/` | New language or fix ([guide](docs/adding-a-language.md)) |
| Location data | `src/data/` | District, city and hospital names |
| Database | `src/server/db/` | Data model and queries |
| Security | API routes and `src/server/` | Validation, privacy, abuse |
| Documentation | `README.md`, `DEVELOPERS.md`, `docs/` | Guides and reference |
| Testing | `tests/` | Unit and integration tests |

Not a coder? See [docs/team.md](docs/team.md) for bot, design, writing,
translation, social media, advisory and sponsor roles.

## How to contribute a feature

1. **Open or find an issue.** Comment that you are working on it, so two people
   do not change the same area.
2. **Read the existing code and tests** before you change anything.
3. **Put logic in the right module.** A new matching rule belongs in the shared
   logic or the alert service, not in a page.
4. **Add or update tests** for blood rules, donor eligibility, request status,
   contact privacy, rate limits, parsing or bot links.
5. **Update the docs** in the same pull request.
6. **Open a pull request** with what changed, why, which files, how you tested,
   and screenshots for a UI change.

The full workflow, branch rule and review rule are in
[CONTRIBUTING.md](CONTRIBUTING.md).

### Contribution principles

1. Keep changes focused and easy to review.
2. Avoid new dependencies unless they are needed.
3. Never commit keys, tokens, passwords or private data.
4. Do not expose donor or patient contact information.
5. Keep the low-bandwidth and mobile experience usable.
6. Include tests for important business logic.

## Development rules

**Blood compatibility.** `src/shared/blood-logic.ts` is the only place for
compatibility and cooldown rules. Do not copy the rules into a page or a route.
Changes need tests.

**Message parsing.** `src/features/whatsapp/parser/` uses deterministic rules,
not paid AI calls. New patterns return the same `ParsedMessage` structure.

**Database.** `src/server/db/` is the persistence layer. `client.ts` owns the
pool and schema bootstrap. Each repository owns the queries for one table.
Import from `@/server/db`, and add a repository instead of copying a query. The
DDL lives in `src/server/db/schema.ts`, with a byte-identical copy in
`migrations/0001_init.sql` that a test checks.

Prisma Client is being added in small steps. `prisma/schema.prisma` lists only
the models that have moved; `src/server/db/prisma.ts` owns the client. `npm
install` runs `prisma generate`. Keep `pg` for tables that have not moved, and
do not use Prisma Migrate: `schema.ts` and `migrations/` stay the source of
truth. Use `npm run prisma:studio` to inspect the migrated models.

**Privacy and request status.** Contact information must stay hidden after a
request is fulfilled, cancelled or expired. Any read, display or export of
personal data must keep this rule.

**Donor alerts.** `src/server/alerts/` matches donors and prevents duplicate
alerts. New features must respect availability, compatibility, cooldowns and
approved WhatsApp templates. Predictive shortage alerts (`src/server/alerts/predictive.ts`,
`src/shared/demand-forecast.ts`) are stricter: the weekly forecast job only
messages donors with `predictive_opt_in` (chosen at registration and changeable
from the donor page), caps each donor to one predictive
alert every 14 days and at most 2 per 30 days (env-tunable), and records every
send in `predictive_alerts` so alert-to-response conversion can be measured
with `getPredictiveAlertMetrics()`. `PREDICTIVE_ALERT_MAX_PER_FORECAST` caps
messages per forecast, not donors. A claimed alert is `PENDING` until the
transport accepts it; a `FAILED` claim, or a `PENDING` claim older than
`PREDICTIVE_CLAIM_STALE_MINUTES` from a crashed sender, can be reclaimed for
the same forecast, but a `SENT` claim cannot. A YES/NO reply only attaches to the newest `SENT`
alert from the last 7 days that has no response yet. The retention purge
deletes predictive-alert rows after 90 days; the frequency caps only look
back 30 days.

**Donor re-engagement.** The daily `GET`/`POST /api/cron/donor-refresh` cron
calls `runDonorReengagement()` from `src/server/alerts/reengagement.ts` before
it switches off stale donors. A donor is due once when the last confirmation
is at least 60 days old, the donor is still available and not paused, the
donation cooldown (90 days) has passed, the donor is not stale (180 days),
the current UTC hour is outside quiet hours, and no reminder was sent in the
last 90 days. The rules live in `isDueForReengagement()` in
`src/server/donor-freshness.ts`, and each successful send records
`donors.reengagement_sent_at`. One reminder goes to the first ready linked
transport. WhatsApp needs the approved `WHATSAPP_REENGAGEMENT_TEMPLATE` with
one body parameter, the donor page URL; Telegram and Discord use the
`reengagement` dictionary string. Cron responses include a `reengagement`
summary: candidates, sent, failed and skipped.

**Webhook integrity.** Inbound WhatsApp deliveries must carry a valid
`X-Hub-Signature-256` built with `WHATSAPP_APP_SECRET`; the site compares it in
constant time. A retried delivery is acknowledged once and ignored the second
time. Telegram updates must carry the secret header; the endpoint fails closed
without `TELEGRAM_WEBHOOK_SECRET`.

## API reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/chat` | Web chat message (optional `lang`: `en`/`ne` UI language); uses the same bot brain as WhatsApp, Telegram and Discord |
| `GET` | `/api/requests` | List filtered, paginated requests |
| `POST` | `/api/requests` | Create a request |
| `GET` | `/api/requests/[code]` | Read one request |
| `PATCH` | `/api/requests/[code]` | Update, fulfil or cancel a request. Every close (`FULFILLED` or `CANCELLED`) and manage action needs the private `closeToken` returned when the request was created. The status page keeps this token in session storage for the poster and never includes it in public share links. Legacy rows created before close tokens (`close_token_hash` is null) cannot be closed from the public page; an admin can close them from `/admin/operations`, and a bot chat can use `DONE` or `/done`. |
| `GET` | `/api/donors` | Donor aggregates |
| `POST` | `/api/donors` | Register a donor |
| `PATCH` | `/api/donors` | Update availability, weekly schedule and preferences. Needs the signed device cookie from `POST /api/donors/claim`; a phone number alone is rejected with `401`. |
| `POST` | `/api/reports` | Report a request |
| `GET` | `/api/reports` | Moderator report list |
| `POST` | `/api/sponsor-reports` | Report a payment from the support page (stored `PENDING`, rate-limited) |
| `GET`/`PATCH` | `/api/admin/sponsors` | Owner queue of payment reports; approve or hide one (`REPORTS_SECRET` or `CRON_SECRET` as Bearer) |
| `GET` | `/api/health` | Application and configuration health. Detailed bot metrics (per-command counts, recent-error names) are included only with the admin secret as `Authorization: Bearer …` (`REPORTS_SECRET` or `CRON_SECRET`); the secret is never accepted via `?token=`, and the public response carries only aggregate verification totals and an error count |
| `GET`/`POST` | `/api/cron/expire` | Expire old requests and escalate unanswered ones. Escalation widens alerts to compatible donors outside the original district, tells the requester through their channel with SMS fallback, and reports widened send counts. |
| `GET`/`POST` | `/api/cron/retry-alerts` | Retry failed alerts |
| `GET`/`POST` | `/api/cron/purge` | Purge old personal data |
| `GET`/`POST` | `/api/cron/donor-refresh` | Switch off stale donors and send re-engagement reminders (paused alerts, quiet hours, cooldown and repeat cap respected) |
| `GET`/`POST` | `/api/cron/renew-reminders` | Send pre-expiry renew links |
| `GET`/`POST` | `/api/cron/monitoring` | Hourly failed-alert notification and daily summary (no personal data) |
| `GET`/`POST` | `/api/cron/predictive-alerts` | Weekly demand forecast by district/blood group; pre-alert opted-in donors in spiking cells |
| `GET`/`POST` | `/api/webhooks/whatsapp` | WhatsApp verification and messages |
| `POST` | `/api/webhooks/telegram` | Telegram updates |
| `POST` | `/api/webhooks/discord` | Discord interactions |

Request listing supports `status`, `district`, `bloodGroup`, `urgency`, `limit`
and `offset`. Public responses hide contact information when a request is no
longer active.

### Admin pages

Admin pages now use a signed-in session. Set `ADMIN_EMAILS` to the allowed
admin addresses and `ADMIN_SESSION_SECRET` (or reuse `REPORTS_SECRET` /
`CRON_SECRET`) to sign sessions. A passwordless email link is sent to an
allowed address; the signed session cookie expires after 8 hours. The old
`?token=` URL form is no longer accepted on admin pages. API routes still
accept the Bearer secret as a temporary migration path.

They are not linked from the public site.

| Page | Purpose |
| --- | --- |
| `/admin/alerts` | Failed donor alerts and delivery counts |
| `/admin/ops` | Operator health check: latest cron run per job, stale jobs, recent failed alerts and an admin-only retry action |
| `/admin/operations` | Active requests with donor offers, alert delivery, Mark fulfilled with an optional matching blood bank, stock group and units used (shows an error when the bank record is rejected), and escalate actions |
| `/admin/moderation` | Reported requests |
| `/admin/hospitals` | Verified hospital list |
| `/admin/hospital-confirmations` | Issue and revoke one-time hospital confirmation links for a request |
| `/admin/analytics` | Anonymous usage and impact totals |
| `/admin/blood-banks` | Blood-bank stock with fallback and fulfillment counts per blood group; record the one bank, stock group and units used that fulfilled any fulfilled or arranged request so only it gets the credit and its stock drops by those units, with an error when the record is rejected |

## Testing

- `npm test` runs unit tests and the axe accessibility check in jsdom.
- Files ending in `.db.test.ts` need `TEST_DATABASE_URL` and PostgreSQL
  (`docker compose up -d`).
- `A11Y_BASE_URL=https://ragatlive.vercel.app npm test` runs the axe check
  against a running site.
- `color-contrast` is disabled in jsdom. Contrast and reflow are checked in a
  real browser; see [ACCESSIBILITY.md](ACCESSIBILITY.md).

## Deployment

The site runs on Vercel with a PostgreSQL database. Scheduled jobs are defined
in `vercel.json`. Set every secret in the deployment settings, never in a file.

The app reads the client address from `x-vercel-forwarded-for`, then
`x-real-ip`, then the last `x-forwarded-for` value. The first
`x-forwarded-for` value is ignored because a caller can set it. A reverse proxy
must set `x-real-ip` (nginx: `proxy_set_header X-Real-IP $remote_addr`) or
append the client address to `x-forwarded-for`. If it sends neither, every
caller shares one rate-limit bucket.

Known production gaps, each with an issue:

- Database required and backups: #127 (#128 runbook and manual backup script landed; configure provider daily backups)
- SMS provider for OTP: #125 (Twilio support landed; a paid plan is still needed for public traffic)
- Email domain and delivery events: #126 (Resend code sending landed; free `onboarding@resend.dev` only reaches the account owner)
- Monitoring and alerting: #130 (hourly failed-alert summary and daily summary route landed; configure an external uptime check on `/api/health`)
- Admin sign-in: #129
- Bot production readiness: #21, #89, #133

## Documentation

- [docs/README.md](docs/README.md) — documentation index.
- [docs/adding-a-language.md](docs/adding-a-language.md) — add a language.
- [docs/extending-features.md](docs/extending-features.md) — add a page, route,
  bot channel, cron job, table, env var or test.
- [docs/whatsapp-setup.md](docs/whatsapp-setup.md) — Meta setup, step by step.
- [docs/team.md](docs/team.md) — roles and work rules.
- [docs/reference.md](docs/reference.md) — the original blueprint and data model.
- [ACCESSIBILITY.md](ACCESSIBILITY.md) — accessibility target and gaps.

---

Last reviewed: 2026-12-25
