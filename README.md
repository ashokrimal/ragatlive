<p align="center">
  <img src="public/assets/aistudio/file_00000000288082118b65a417630de3b9_1bcdb991.png" alt="RagatLive — Donate, Request, Save Lives" width="100%" />
</p>

<h1 align="center">🩸 RagatLive</h1>

<p align="center"><strong>Every second matters. Every donor counts.</strong></p>

<p align="center">
  A free, open-source blood donation and emergency blood request coordination platform built for Nepal.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Open%20Source-MIT-green?style=for-the-badge" alt="MIT License" />
  <img src="https://img.shields.io/badge/Community-Maintained-blue?style=for-the-badge" alt="Community Maintained" />
  <img src="https://img.shields.io/badge/Platform-Web%20%7C%20WhatsApp-red?style=for-the-badge" alt="Web and WhatsApp" />
  <img src="https://img.shields.io/badge/Region-Nepal-red?style=for-the-badge" alt="Nepal" />
</p>

<p align="center">
  <a href="https://github.com/ashokrimal/ragatlive">Repository</a> ·
  <a href="https://github.com/ashokrimal/ragatlive/graphs/contributors">Contributors</a> ·
  <a href="https://github.com/ashokrimal/ragatlive/issues">Report an Issue</a> ·
  <a href="https://github.com/ashokrimal/ragatlive/blob/main/LICENSE">MIT License</a>
</p>

---

## Table of Contents

- [About](#-about-ragatlive)
- [What is RagatLive for?](#-what-is-ragatlive-for)
- [How to use RagatLive](#-how-to-use-ragatlive)
- [How it works](#-how-ragatlive-works)
- [Features](#-features)
- [Technology stack](#-technology-stack)
- [Getting started](#-getting-started)
- [Project architecture](#-project-architecture)
- [Contributing](#-open-source-development)
- [Development rules](#-important-development-rules)
- [API reference](#-api-reference)
- [Privacy, safety and reliability](#-privacy-safety-and-reliability)
- [Project transparency](#-project-transparency)
- [Creator and contributors](#-creator-maintainers-and-contributors)
- [Roadmap](#%EF%B8%8F-future-roadmap)
- [Community and support](#-community-and-support)
- [License](#-license)

---

## ❤️ About RagatLive

Finding compatible blood during an emergency should not depend on knowing the right person, being part of a particular organization, or having access to an expensive service.

Yet when someone needs blood, families often spend valuable time contacting friends, searching social media groups, posting messages, and waiting for responses.

RagatLive aims to make this process simpler, faster, and more accessible. It connects people who need blood with people willing to donate.

It provides a shared platform where:

- Patients and their families can publish emergency blood requests.
- Blood donors can register and indicate their availability.
- People can discover active blood requests by location and blood group.
- Donors can receive compatible blood request notifications through WhatsApp.
- Requesters can share a live status link with family members and potential donors.
- Anyone can help identify and report fraudulent or misleading requests.
- Developers and volunteers can contribute to improving the platform.

RagatLive is designed around accessibility. People can use the web platform without creating an account, and the WhatsApp integration provides another way to access its services.

<!-- Add screenshots here, e.g.:
<p align="center">
  <img src="docs/screenshots/board.png" width="280" alt="Live request board" />
  <img src="docs/screenshots/request.png" width="280" alt="Request status page" />
</p>
-->

## 🎯 What is RagatLive for?

| Problem | How RagatLive helps |
| --- | --- |
| Difficulty finding compatible donors | Blood group compatibility matching |
| Time wasted sharing requests repeatedly | One shareable live request link |
| People unaware of nearby requirements | District-based request discovery |
| Donors receiving irrelevant requests | Blood group and location-based matching |
| Outdated emergency posts | Automatic request expiry and live status |
| Fake or misleading requests | Community reporting mechanism |
| Limited access to applications | Web and WhatsApp interaction |
| Unnecessary exposure of personal information | Contact visibility and privacy controls |

### Our objectives

- Make blood donation coordination accessible to everyone.
- Reduce the time required to communicate emergency blood requirements.
- Encourage voluntary blood donation.
- Build a transparent and community-maintained platform.
- Provide a foundation for future blood donation initiatives.
- Keep the software free and open source.

---

## 🌐 How to use RagatLive

RagatLive is designed for ordinary people, not just technical users. **No account is required to publish a blood request through the web platform.**

### 1. For patients and families

<details>
<summary><strong>📢 Request blood during an emergency</strong></summary>

1. Open the RagatLive website.
2. Go to the blood request section.
3. Enter the required blood group.
4. Select the location and district.
5. Provide the contact number and required blood units.
6. Select the urgency of the request.
7. Submit the request.

Once published:

- Your request appears on the live blood request board.
- A unique request code is generated.
- You receive a shareable request status link.
- You can share the link with friends, family, and potential donors.
- Compatible registered donors may receive WhatsApp notifications when that service is configured.

**Track your request.** Every request has a dedicated status page. Share it so other people can check whether blood is still required.

**When blood is arranged.** Use the **Mark as Fulfilled** option and verify the request using the last four digits of the registered contact number. Once fulfilled, the request is removed from the active listings and its contact number is hidden.

</details>

### 2. For blood donors

<details>
<summary><strong>🩸 Register as a blood donor</strong></summary>

Anyone willing to donate can register through the donor registration page. Registration collects the information needed for matching:

- Name
- Contact number
- Blood group
- District
- Donation availability

After registration:

- You become part of the donor directory used for matching.
- You can manage your availability.
- You may receive relevant WhatsApp blood request notifications when the notification service is enabled.
- Your contact information is not publicly displayed.

Donor matching considers:

- Blood group compatibility
- District
- Availability
- The 90-day donation cooldown
- Whether the donor is the requester

</details>

### 3. For people looking for blood

<details>
<summary><strong>🔎 Discover active blood requests</strong></summary>

The live request board shows currently active requests. You can filter by:

- District
- Blood group
- Urgency

Each request contains relevant information about the requirement and a link to its live status page. Contact information is available only while the request remains active.

</details>

### 4. For WhatsApp users

<details>
<summary><strong>💬 Use RagatLive through WhatsApp</strong></summary>

RagatLive includes a WhatsApp Cloud API integration. Depending on the configured service, users can interact with the platform by sending supported messages.

The system understands **English, Nepali, and Roman Nepali**. The message parser extracts information from supported natural-language requests and processes them through the same request-handling logic used by the website. Request status operations are also supported.

Visit the `/whatsapp` page on the deployed platform to see the connected bot number and supported commands.

> WhatsApp functionality depends on the deployment having the required Meta credentials and configuration.

</details>

### 5. For the community

<details>
<summary><strong>🛡️ Help keep RagatLive trustworthy</strong></summary>

Anyone visiting a request status page can report suspicious requests. Report categories include:

- Fake request
- Incorrect contact number
- Duplicate request
- Abusive or misleading content
- Other concerns

Three distinct reporters are required to automatically close a reported request. This reduces the possibility of a single person maliciously removing a legitimate emergency request.

</details>

---

## 🔄 How RagatLive works

```mermaid
flowchart TD
    A[Someone needs blood] --> B{Choose access method}

    B --> C[Website]
    B --> D[WhatsApp]

    C --> E[Submit blood request]
    D --> E

    E --> F[Validate request]
    F --> G[Save request]
    G --> H[Generate unique request code]
    H --> I[Publish live status page]

    G --> J[Find compatible donors]
    J --> K[Check district and availability]
    K --> L[Check blood group compatibility]
    L --> M[Check donation cooldown]
    M --> N[Send WhatsApp alerts if configured]

    I --> O[People share and track request]
    N --> P[Potential donors respond]

    P --> Q{Blood arranged?}
    O --> Q

    Q -->|Yes| R[Mark request fulfilled]
    Q -->|Not yet| S[Keep request active]

    R --> T[Hide contact information]
    S --> U[Expire automatically after 24 hours]
```

---

## ✨ Features

| Feature | Description |
| --- | --- |
| Live Blood Request Board | Discover active blood requests |
| District Filtering | Filter requests across Nepal |
| Blood Group Filtering | Find requests by blood group |
| Urgency Filtering | Identify urgent requirements |
| Shareable Request Pages | Unique request links and live status |
| Request Management | Create, fulfil, and cancel requests |
| Donor Registration | Register as a voluntary donor |
| Availability Management | Pause or enable donor availability |
| Blood Compatibility | ABO/Rh compatibility logic |
| Donation Cooldown | 90-day donor cooldown |
| WhatsApp Integration | Create and manage requests through supported messages |
| Donor Notifications | Match and notify eligible donors |
| Multilingual Parser | English, Nepali, and Roman Nepali |
| Automatic Expiry | Expire requests after 24 hours |
| Community Reporting | Report suspicious requests |
| Privacy Protection | Hide contact information when requests are no longer active |
| Rate Limiting | Protect public endpoints against excessive requests |
| PWA Support | Installable web application |
| Offline Page | Inform users when live services require connectivity |
| Contributor Recognition | Automatically display GitHub contributors and contributions |
| Health Monitoring | Database and service configuration health checks |
| Bot Channels Page | One page with instructions and install links for WhatsApp, Telegram and Discord |
| Donor Directory | Opt-in public donor list, leaderboards and donor profiles |
| Donation Certificate | Downloadable PDF certificate for a donor's recorded donations |
| Device Account Claim | Manage a donor account from a browser with a phone code and a signed device cookie |
| Legal Pages | Terms of Service and Privacy Policy |
| Data Retention | Scheduled purge of old personal data and old messages |

---

## 🧰 Technology stack

| Technology | Purpose |
| --- | --- |
| Next.js (App Router) | Application framework |
| React | User interface |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| PostgreSQL | Persistent data storage |
| Node.js | Server-side execution |
| `pg` | PostgreSQL connectivity |
| Upstash Redis | Distributed rate limiting |
| WhatsApp Cloud API | WhatsApp communication |
| Meta Webhooks | Incoming WhatsApp messages |
| GitHub API | Contributor information |
| Vercel | Deployment and scheduled jobs |
| Web App Manifest | Installable application support |
| Service Workers | Offline experience and asset caching |

### Architectural principles

- **Accessibility first:** keep the platform easy to use on mobile devices.
- **Privacy first:** do not unnecessarily expose donor or requester information.
- **Cost conscious:** prefer free, deterministic solutions where possible.
- **Community driven:** keep development open to contributors.
- **Modular architecture:** introduce new features without rewriting existing functionality.
- **Reliability:** validate requests and keep emergency information current.

---

## 🚀 Getting started

### Prerequisites

- Node.js 22 (see `.nvmrc`) and npm
- A PostgreSQL database
- *(Optional)* An Upstash Redis database for rate limiting
- *(Optional)* Meta WhatsApp Cloud API credentials for WhatsApp features

### Run locally

```bash
# 1. Clone the repository
git clone https://github.com/ashokrimal/ragatlive.git
cd ragatlive

# 2. Install dependencies from the lockfile
npm ci

# 3. Configure environment variables
cp .env.example .env.local
# Open .env.local and fill in the values (see below)

# 4. Start the development server
npm run dev
```

Then open <http://localhost:3000>.

### Environment variables

`.env.example` lists every variable the project reads. In general you will need to provide:

| Area | What to configure |
| --- | --- |
| Database | PostgreSQL connection string |
| Rate limiting | Upstash Redis credentials |
| WhatsApp | Meta Cloud API token, phone number ID, webhook verify token, and app secret (`WHATSAPP_APP_SECRET`) |
| Telegram | Bot token (`TELEGRAM_BOT_TOKEN`) and webhook secret (`TELEGRAM_WEBHOOK_SECRET`) |
| Moderation | Credentials protecting the moderator reports endpoint |
| Contributors page | Optional GitHub token to avoid API rate limits |

`WHATSAPP_APP_SECRET` is the app secret from the Meta dashboard (App settings → Basic), not the webhook verify token. Until it is set, `POST /api/webhooks/whatsapp` answers `503` rather than trusting an unverified caller, and a delivery whose `X-Hub-Signature-256` does not match it is rejected with `401`.

#### Telegram bot

The same bot brain answers on Telegram through `@RagatLiveBot`. Two variables are needed, and the endpoint fails closed without the second one:

- `TELEGRAM_BOT_TOKEN` — the token BotFather gave you. It is a secret: keep it in `.env.local` or in the deployment's environment variables, never in the repository.
- `TELEGRAM_WEBHOOK_SECRET` — a long random string (`openssl rand -hex 32`) that Telegram echoes back on every delivery as `X-Telegram-Bot-Api-Secret-Token`. Without it, anyone who learns the URL could post or close requests.

Point the bot at the deployment once the site is reachable:

```bash
TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... \
  NEXT_PUBLIC_SITE_URL=https://your-deployment.example npm run telegram:webhook
```

The script calls `getMe` (so a wrong token fails immediately), registers `${NEXT_PUBLIC_SITE_URL}/api/webhooks/telegram`, and prints `getWebhookInfo` so a delivery error is visible. Telegram only delivers over HTTPS, so use a deployed URL rather than `localhost`. To remove the webhook, call `https://api.telegram.org/bot<token>/deleteWebhook`.

Commands work with or without a slash: `/start`, `/help`, `need …`, `status`, `done`, `pause`, `available`, `donated`, plus the same free-text Nepali, Roman Nepali and English requests the WhatsApp bot understands. A request posted from Telegram stores `tg:<id>` as its requester and still needs the contact number typed into the message, because Telegram does not expose phone numbers.

> **Never commit `.env.local` or any real secrets.**

### Useful commands

Check `package.json` for the authoritative list of scripts. Typically:

```bash
npm run dev        # start the development server
npm run build      # create a production build
npm run typegen    # generate Next.js route types (next-env.d.ts)
npm run typecheck  # type-check the project
npm test           # run the unit tests
```

---

## 🏗️ Project architecture

RagatLive follows a modular Next.js App Router architecture. The application separates user interfaces, API endpoints, business logic, data storage, and external integrations.

```mermaid
flowchart TB
    U[Users and Donors]

    subgraph Interfaces
        W[Next.js Web Application]
        WA[WhatsApp Cloud API]
    end

    subgraph Backend
        API[Next.js API Routes]
        BL[Business Logic]
        PARSER[Message Parser]
        ALERT[Donor Alert Service]
    end

    subgraph Storage
        DB[(PostgreSQL)]
        REDIS[(Upstash Redis)]
    end

    EXT[GitHub API]
    META[Meta WhatsApp API]

    U --> W
    U --> WA
    W --> API
    WA --> PARSER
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
├── public/
│   ├── icons/
│   ├── manifest.webmanifest
│   └── sw.js
├── src/
│   ├── app/
│   │   ├── page.tsx
│   │   ├── request/
│   │   ├── donor/
│   │   ├── donors/
│   │   ├── bots/
│   │   ├── whatsapp/
│   │   ├── privacy-policy/
│   │   ├── terms-of-service/
│   │   ├── contributors/
│   │   ├── r/
│   │   └── api/
│   │       ├── requests/
│   │       ├── donors/
│   │       ├── reports/
│   │       ├── health/
│   │       ├── cron/
│   │       └── webhooks/
│   ├── components/      # shared client and server components
│   ├── data/            # districts, cities and hospitals
│   ├── features/        # WhatsApp, Telegram and Discord transports and parsers
│   ├── server/          # database, repositories, alerts, auth, retention
│   └── shared/          # i18n, blood logic and other shared rules
├── docs/               # technical reference
├── tests/              # unit and database-backed tests
├── .github/            # CI, Dependabot, issue and pull request templates
├── docker-compose.yml  # local PostgreSQL for the DB-backed tests
├── vercel.json
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

This is a conceptual overview of the main project areas, not an exhaustive listing of every file.

### Core modules and responsibilities

| File / Directory | Responsibility |
| --- | --- |
| `src/server/db/` | Database client, one repository per table, and request expiry |
| `migrations/` | Versioned SQL, kept in sync with the runtime schema |
| `src/shared/blood-logic.ts` | Blood compatibility and donation cooldown rules |
| `src/server/alerts/` | Donor matching and notification dispatch |
| `src/server/rate-limit.ts` | Public API rate limiting |
| `src/features/whatsapp/parser/` | Rule-based multilingual message parsing |
| `src/features/whatsapp/` | WhatsApp bot state management and Cloud API integration |
| `src/features/telegram/` | Telegram transport: webhook handling, replies and inline buttons |
| `src/shared/contributors.ts` | GitHub contributor information and feature attribution |
| `src/data/` | Nepal's district, city and hospital information |
| `src/app/api/` | Backend API endpoints and integrations |
| `src/components/` | Reusable interface components |

---

## 👨‍💻 Open source development

**Built by the community, maintained by contributors.**

RagatLive's development is not restricted to a single developer or organization. Anyone interested in technology, healthcare accessibility, blood donation awareness, or community development is welcome. You do not need to be an experienced developer: designers, translators, testers, healthcare professionals, and volunteers can all make meaningful contributions.

**Join the contributor Slack.** [RagatLive on Slack](https://join.slack.com/t/raktaopensour-dxu1049/shared_invite/zt-4jkbelpsy-TTZhLjt2xy30_lOMlP9ohg) is where contributors ask questions, discuss ideas before opening an issue, and coordinate work on the project.

### Where can you contribute?

| Contribution area | Where to work | Examples |
| --- | --- | --- |
| Frontend | `src/app/`, `src/components/` | Improve pages, forms and responsive layouts |
| Blood request system | `src/app/api/requests/` | Request workflows and validation |
| Donor system | `src/app/api/donors/` | Donor registration and availability |
| Blood compatibility | `src/shared/blood-logic.ts` | Compatibility rules and tests |
| Notifications | `src/server/alerts/` | Matching and alert improvements |
| WhatsApp | `src/features/whatsapp/` | Bot commands and messaging |
| Interface language | `src/shared/i18n/` | Add a language or fix a translation ([guide](docs/adding-a-language.md)) |
| Chat parsing | `src/features/whatsapp/parser/` | Nepali and Roman Nepali message parsing |
| Location data | `src/data/` | District, city and hospital information |
| Database | `src/server/db/` | Data model and repository improvements |
| Security | API routes and `src/server/` | Validation, privacy and abuse prevention |
| Documentation | `README.md` and [`docs/`](docs/README.md) | User guides, translation guide and extension guide |
| Testing | `tests/` | Unit and integration tests |

Not a coder? The project also needs bot maintainers, designers, writers,
translators, social media and community helpers, nonprofit advisors and
sponsors. See [docs/team.md](docs/team.md) for every role and open the
[volunteer form](https://github.com/ashokrimal/ragatlive/issues/new?template=volunteer.yml)
to join.

### Contributor documentation

- [docs/team.md](docs/team.md) — every team role, the work rules and how to join.
- [docs/whatsapp-setup.md](docs/whatsapp-setup.md) — Meta app, token, app secret,
  webhook and template setup for the WhatsApp bot.
- [docs/recruitment.md](docs/recruitment.md) — short posts to find volunteers and
  partners.
- [docs/adding-a-language.md](docs/adding-a-language.md) — add a language to
  the interface, with the registry, dictionary and test checklist.
- [docs/extending-features.md](docs/extending-features.md) — add a page, API
  route, bot channel, cron job, database table, env var or test.
- [docs/README.md](docs/README.md) — the documentation index and the rule for
  keeping docs current.

### How to contribute a feature

1. **Identify an improvement.** Check existing GitHub issues and discussions to see whether it has already been reported.
2. **Understand the existing implementation.** Read the relevant page, API endpoint, library module, and tests before changing anything.
3. **Implement it in the appropriate module.** Keep business logic separate from UI components. For example, a new donor matching rule belongs in the blood logic or matching service, not duplicated across pages.
4. **Add or update tests**, especially when your change affects blood compatibility, donor eligibility, request status, contact information privacy, rate limiting, or WhatsApp message parsing.
5. **Update documentation** if your feature changes how users interact with RagatLive.
6. **Submit a Pull Request** describing what changed, why, which files or modules were affected, how it was tested, and screenshots for significant UI changes.

### Contribution principles

1. Keep changes focused and easy to review.
2. Avoid introducing unnecessary dependencies.
3. Never commit API keys, passwords, tokens, or private information.
4. Do not expose donor or patient contact information.
5. Preserve existing blood compatibility and privacy safeguards.
6. Avoid introducing paid external services without discussing the implications.
7. Include tests for important business logic.
8. Keep the application usable on low-bandwidth mobile networks.
9. Respect other contributors and maintain constructive discussions.

---

## 🧪 Important development rules

Some parts of RagatLive directly affect emergency communication and personal information. Changes to these modules require particular care.

**Blood compatibility.** `src/shared/blood-logic.ts` is the central location for blood group compatibility and donation cooldown calculations. Do not implement separate compatibility rules in frontend components or API handlers. Any change must be supported by tests.

> Compatibility information in RagatLive is intended for preliminary donor matching. Actual transfusion suitability must always be confirmed by qualified medical professionals and appropriate blood-bank testing.

**Message parsing.** `src/features/whatsapp/parser/` uses deterministic, rule-based parsing. This is intentional: it does not require paid AI API calls. New language patterns should be implemented in the parser and return the established `ParsedMessage` structure. The parser is also the extension point for any future alternative extraction engine.

**Database operations.** `src/server/db/` is the persistence layer: `client.ts` owns the connection pool and schema bootstrap, and each repository file owns the queries for its table. Import from `@/server/db` rather than reaching into a repository directly, and add a new repository instead of duplicating a query. The DDL lives in `src/server/db/schema.ts` as the runtime source of truth, with a matching versioned copy in `migrations/0001_init.sql` that a test keeps byte-identical.

**Privacy and request status.** Contact information must not be exposed after a request becomes fulfilled, cancelled, or expired. Any feature that reads, displays, or exports personal information must preserve the existing privacy rules.

**Donor notifications.** `src/server/alerts/` matches eligible donors and prevents duplicate alerts. New notification features must respect donor availability, compatibility, cooldowns, and approved WhatsApp messaging requirements.

---

## 🔌 API reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/requests` | Retrieve filtered and paginated requests |
| `POST` | `/api/requests` | Create a blood request |
| `GET` | `/api/requests/[code]` | Retrieve request information |
| `PATCH` | `/api/requests/[code]` | Update or fulfil a request |
| `GET` | `/api/donors` | Retrieve donor aggregates |
| `POST` | `/api/donors` | Register a donor |
| `PATCH` | `/api/donors` | Update donor availability |
| `POST` | `/api/reports` | Report a suspicious request |
| `GET` | `/api/reports` | Retrieve reports for authorized moderators |
| `GET` | `/api/health` | Check application health |
| `GET` / `POST` | `/api/cron/expire` | Process expired requests |
| `GET` / `POST` | `/api/webhooks/whatsapp` | WhatsApp webhook verification and messages |
| `POST` | `/api/webhooks/telegram` | Telegram updates (secret header required; `GET` answers `405`) |

The request listing endpoint supports the filters `status`, `district`, `bloodGroup`, and `urgency`, with pagination through `limit` and `offset`. Public request responses hide contact information when a request is no longer active.

---

## 🔐 Privacy, safety and reliability

RagatLive handles information that can be sensitive, especially during medical emergencies. Privacy and reliability are core project requirements.

**Request privacy**

- Contact numbers are hidden when requests are no longer active.
- Requests automatically expire after 24 hours.
- Public request pages do not expose expired contact information.
- Requesters must verify their identity using the last four digits of their contact number to fulfil a request through the web.

**Donor privacy**

- Donor phone numbers are never publicly returned by the donor API.
- Donor contact information is not displayed on the public board.
- Notifications are sent privately through WhatsApp when configured.
- Donors can change their availability.

**Abuse prevention**

- Public endpoints use rate limiting.
- Suspicious requests can be reported.
- Multiple distinct reports are required for automatic closure.
- Moderator access to reports is protected.
- Telegram updates must carry the `X-Telegram-Bot-Api-Secret-Token` header matching `TELEGRAM_WEBHOOK_SECRET` (constant-time compare); without the secret the endpoint fails closed with `503`, and a repeated `update_id` is ignored so a retry cannot post twice.

**Webhook integrity**

- Inbound WhatsApp deliveries must carry Meta's `X-Hub-Signature-256` HMAC-SHA256 over the raw request body, keyed with `WHATSAPP_APP_SECRET` and compared in constant time. A missing or forged signature is rejected with `401`; without the secret configured the endpoint fails closed with `503` instead of trusting the caller.
- Inbound message ids are recorded, so a delivery Meta retries is acknowledged with `200` and ignored the second time — one WhatsApp message can never create two requests or send two replies.

**Emergency information**

RagatLive is a coordination platform, not a hospital, blood bank, or medical authority. It does not collect, store, test, or supply blood. Users should verify donor availability and coordinate with authorized hospitals or blood banks before any donation or transfusion.

> ⚠️ In a medical emergency, contact the appropriate healthcare facility immediately. Do not delay medical treatment while waiting for a response on RagatLive.

---

## 📊 Project transparency

The project includes a dedicated `/contributors` page. It retrieves GitHub contributor information, displays contribution statistics and avatars, and maps recent commits to feature categories. This information is generated from repository activity rather than maintained as a manual list.

- GitHub provides contributor statistics.
- Recent commits are analyzed for feature attribution.
- Results are cached to reduce unnecessary GitHub API requests.
- If GitHub is unavailable or rate-limited, the page links to the repository's contributor graph instead.

---

## 🏆 Creator, maintainers and contributors

### Project creator

**Ashok Rimal** is the original creator of RagatLive, responsible for initiating the project and establishing its initial architecture and direction.

- GitHub: [@ashokrimal](https://github.com/ashokrimal)
- Portfolio: [ashokrimal.com.np](https://ashokrimal.com.np)

### Maintainers

RagatLive is maintained through the contributions of its open-source community. Maintainers help with reviewing and merging contributions, managing issues and feature requests, maintaining project quality, reviewing security-sensitive changes, coordinating releases, and keeping documentation up to date.

Roles are listed in [docs/team.md](docs/team.md). For the current list of
people who have contributed code, see the
[GitHub Contributors](https://github.com/ashokrimal/ragatlive/graphs/contributors)
page.

### Contributors

Every contribution matters, whether it is a new feature, a bug fix, documentation, a translation, a design suggestion, or a test.

### Supporters

Not everyone needs to write code. You can help by:

- Sharing RagatLive with friends and family.
- Encouraging voluntary blood donation.
- Reporting bugs and suggesting improvements.
- Helping verify local district and hospital information.
- Supporting Nepali language improvements.
- Sharing feedback about accessibility.
- Helping hospitals, blood banks, and community organizations discover the project.

---

## 🗺️ Future roadmap

The following are potential areas for community development, **not promises** of implemented functionality.

| Area | Potential improvements |
| --- | --- |
| Donor network | Better donor discovery and availability management |
| Real-time updates | WebSockets or server-sent events for live request status |
| Accessibility | Improved multilingual and assistive technology support |
| Maps | Location-based donor and blood request discovery |
| Verification | Stronger request and donor verification workflows |
| Notifications | Additional notification channels |
| Community | Better moderation and volunteer coordination |
| Analytics | Anonymous platform usage and impact statistics |
| Healthcare integration | Collaboration with authorized blood banks and hospitals |
| Documentation | Dedicated contributor and API documentation |

Ideas are welcome. Please open a GitHub issue before undertaking large architectural changes.

---

## 💬 Community and support

| Purpose | Where |
| --- | --- |
| Source code | [GitHub Repository](https://github.com/ashokrimal/ragatlive) |
| Bug reports | [GitHub Issues](https://github.com/ashokrimal/ragatlive/issues) |
| Feature requests | [GitHub Issues](https://github.com/ashokrimal/ragatlive/issues) |
| Contributors | [GitHub Contributors](https://github.com/ashokrimal/ragatlive/graphs/contributors) |
| Project creator | [Ashok Rimal](https://github.com/ashokrimal) |
| Contributor chat | [RagatLive on Slack](https://join.slack.com/t/raktaopensour-dxu1049/shared_invite/zt-4jkbelpsy-TTZhLjt2xy30_lOMlP9ohg) |
| Contributing guide | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Team roles and how to join | [docs/team.md](docs/team.md) |
| Volunteer form | [Open a volunteer issue](https://github.com/ashokrimal/ragatlive/issues/new?template=volunteer.yml) |
| WhatsApp bot setup | [docs/whatsapp-setup.md](docs/whatsapp-setup.md) |
| Recruitment posts | [docs/recruitment.md](docs/recruitment.md) |
| Code of Conduct | [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) |
| Security policy | [SECURITY.md](SECURITY.md) |
| Accessibility | [ACCESSIBILITY.md](ACCESSIBILITY.md) |
| Documentation index | [docs/README.md](docs/README.md) |
| Adding a language | [docs/adding-a-language.md](docs/adding-a-language.md) |
| Extending features | [docs/extending-features.md](docs/extending-features.md) |
| Technical reference | [docs/reference.md](docs/reference.md) |

When reporting a bug, please include a clear description, steps to reproduce, expected behavior, and screenshots where relevant.

> **Please never include real patient information, donor phone numbers, access tokens, or other private information in public issues.**

---

## 📜 License

RagatLive is distributed under the [MIT License](https://github.com/ashokrimal/ragatlive/blob/main/LICENSE). You are free to use, study, modify, distribute, and build upon the software for personal or commercial purposes. Please retain the original copyright and license notice.

The software is free and open source. Hosting, databases, messaging providers, and other third-party services may have their own costs and terms.

---

## ❤️ Our mission

Blood donation is an act of humanity. Technology cannot replace the kindness of a donor, the dedication of healthcare professionals, or the work of blood banks. But it can make it easier for people to find one another when help is needed.

RagatLive is a platform maintained by the community, for the community. If you believe access to blood donation coordination should be easier for everyone, join us in building it.

<p align="center">
  <strong>🩸 Donate blood. Save lives. Build together.</strong>
</p>

<p align="center">
  Made with ❤️ by the RagatLive open-source community.
</p>
