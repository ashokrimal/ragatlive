
# 🩸 RagatLive

### Every second matters. Every donor counts.

<p align="center">
  **A free, open-source blood donation and emergency blood request coordination platform built for Nepal.**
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

## ❤️ About RagatLive

Finding compatible blood during an emergency should not depend on knowing the right person, being part of a particular organization, or having access to an expensive service.

Yet, when someone needs blood, families often spend valuable time contacting friends, searching social media groups, posting messages, and waiting for responses.

**RagatLive aims to make this process simpler, faster, and more accessible.**

RagatLive is a free and open-source blood donation and emergency blood request coordination platform designed to connect people who need blood with people willing to donate.

It provides a shared platform where:

- Patients and their families can publish emergency blood requests.
- Blood donors can register and indicate their availability.
- People can discover active blood requests based on location and blood group.
- Donors can receive compatible blood request notifications through WhatsApp.
- Requesters can share a live status link with family members and potential donors.
- Anyone can help identify and report fraudulent or misleading requests.
- Developers and volunteers can contribute to improving the platform.

RagatLive is designed around accessibility. People can use the web platform without creating an account, and the WhatsApp integration provides another way to access its services.

**The goal is simple: connect people who need blood with people who can help.**

## 🎯 What is RagatLive for?

RagatLive is built to address several challenges in emergency blood coordination.

| Problem | How RagatLive helps |
|---|---|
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

RagatLive is designed for ordinary people, not just technical users.

No account creation is required to publish a blood request through the web platform.

### 1. For patients and families

<details>
<summary><strong>📢 Request blood during an emergency</strong></summary>

1. Open the RagatLive website.
2. Navigate to the blood request section.
3. Enter the required blood group.
4. Select the required location and district.
5. Provide the contact number and required blood units.
6. Select the urgency of the request.
7. Submit the request.

Once published:

- Your request appears on the live blood request board.
- A unique request code is generated.
- You receive a shareable request status link.
- You can share the link with friends, family, and potential donors.
- Compatible registered donors may receive WhatsApp notifications when that service is configured.

**Track your request**

Every request has a dedicated status page.

You can share this page so other people can check whether blood is still required.

**When blood is arranged**

Use the Mark as Fulfilled option and verify the request using the last four digits of the registered contact number.

Once fulfilled, the request is removed from the active listings and its contact number is hidden.

</details>

### 2. For blood donors

<details>
<summary><strong>🩸 Register as a blood donor</strong></summary>

Anyone willing to donate can register through the donor registration page.

The registration process collects the information needed for matching, including:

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

**Donor matching considers:**

- Blood group compatibility.
- District.
- Availability.
- The 90-day donation cooldown.
- Whether the donor is the requester.

RagatLive uses these rules to avoid sending irrelevant or inappropriate requests.

</details>

### 3. For people looking for blood

<details>
<summary><strong>🔎 Discover active blood requests</strong></summary>

The live request board allows visitors to discover currently active requests.

You can filter requests by:

- District
- Blood group
- Urgency

Each request contains relevant information about the requirement and a link to its live status page.

Contact information is available only while the request remains active.

</details>

### 4. For WhatsApp users

<details>
<summary><strong>💬 Use RagatLive through WhatsApp</strong></summary>

RagatLive includes a WhatsApp Cloud API integration.

Depending on the configured WhatsApp service, users can interact with the platform by sending supported messages.

The system understands:

- English
- Nepali
- Roman Nepali

The message parser extracts information from supported natural-language requests and processes them through the same request-handling logic used by the website.

The WhatsApp interface also supports request status operations.

Visit the `/whatsapp` page on the deployed platform to see the connected bot number and supported commands.

*WhatsApp functionality depends on the deployment having the required Meta credentials and configuration.*

</details>

### 5. For the community

<details>
<summary><strong>🛡️ Help keep RagatLive trustworthy</strong></summary>

Anyone visiting a request status page can report suspicious requests.

Available report categories include:

- Fake request
- Incorrect contact number
- Duplicate request
- Abusive or misleading content
- Other concerns

Reports help moderators identify potentially fraudulent requests.

Three distinct reporters are required to automatically close a reported request. This reduces the possibility of a single person maliciously removing a legitimate emergency request.

</details>

---

## 🔄 How RagatLive works

The following diagram illustrates the general request and donor coordination process.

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

The following features are implemented in the current project.

| Feature | Description |
|---|---|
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

---

## 🧰 Technology Stack

RagatLive uses a modern web technology stack designed for maintainability, performance, and accessibility.

| Technology | Purpose |
|---|---|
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

- **Accessibility first:** Keep the platform easy to use on mobile devices.
- **Privacy first:** Do not unnecessarily expose donor or requester information.
- **Cost conscious:** Prefer free, deterministic solutions where possible.
- **Community driven:** Keep development open to contributors.
- **Modular architecture:** Make it possible to introduce new features without rewriting existing functionality.
- **Reliability:** Validate requests and keep emergency information current.

---

## 🏗️ Project Architecture

RagatLive follows a modular Next.js App Router architecture.

The application separates user interfaces, API endpoints, business logic, data storage, and external integrations.

### High-level architecture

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

### Important source directories

```text
ragatlive/
│
├── public/
│   ├── icons/
│   ├── manifest.webmanifest
│   └── sw.js
│
├── src/
│   │
│   ├── app/
│   │   ├── page.tsx
│   │   ├── request/
│   │   ├── donor/
│   │   ├── whatsapp/
│   │   ├── contributors/
│   │   ├── r/
│   │   └── api/
│   │       ├── requests/
│   │       ├── donors/
│   │       ├── reports/
│   │       ├── health/
│   │       ├── cron/
│   │       └── webhooks/
│   │
│   ├── components/
│   │   └── PwaInstall.tsx
│   │
│   ├── data/
│   │   └── districts, cities and hospitals
│   │
│   └── lib/
│       ├── db.ts
│       ├── alerts.ts
│       ├── rate-limit.ts
│       ├── blood-logic.ts
│       ├── contributors.ts
│       │
│       ├── ai/
│       │   └── parser.ts
│       │
│       └── whatsapp/
│           └── WhatsApp integration modules
│
├── tests/
│
├── vercel.json
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

*This is a conceptual overview of the main project areas, not an exhaustive listing of every file.*

### Core modules and responsibilities

| File / Directory | Responsibility |
|---|---|
| `src/lib/db.ts` | Database operations, schema creation, persistence and request expiry |
| `src/lib/blood-logic.ts` | Blood compatibility and donation cooldown rules |
| `src/lib/alerts.ts` | Donor matching and notification dispatch |
| `src/lib/rate-limit.ts` | Public API rate limiting |
| `src/lib/ai/parser.ts` | Rule-based multilingual message parsing |
| `src/lib/whatsapp/` | WhatsApp bot state management and Cloud API integration |
| `src/lib/contributors.ts` | GitHub contributor information and feature attribution |
| `src/data/` | Nepal's district, city and hospital information |
| `src/app/api/` | Backend API endpoints and integrations |
| `src/components/` | Reusable interface components |

---

## 👨‍💻 Open Source Development

### Built by the community, maintained by contributors.

RagatLive is an open-source project. Its development is not restricted to a single developer or organization.

Anyone interested in technology, healthcare accessibility, blood donation awareness, or community development is welcome to participate.

Contributors can help improve:

- Frontend development and user experience.
- Backend architecture and API development.
- Blood compatibility and donor matching.
- WhatsApp integrations.
- Nepali language support.
- Accessibility and mobile performance.
- Security and privacy.
- Testing and documentation.
- Community outreach and awareness.

You do not need to be an experienced developer to support RagatLive.

Designers, translators, testers, healthcare professionals, and volunteers can also make meaningful contributions.

### Where can you contribute?

| Contribution Area | Where to work | Examples |
|---|---|---|
| Frontend | `src/app/` and `src/components/` | Improve pages, forms and responsive layouts |
| Blood Request System | `src/app/api/requests/` | Request workflows and validation |
| Donor System | `src/app/api/donors/` | Donor registration and availability |
| Blood Compatibility | `src/lib/blood-logic.ts` | Compatibility rules and tests |
| Notifications | `src/lib/alerts.ts` | Matching and alert improvements |
| WhatsApp | `src/lib/whatsapp/` | Bot commands and messaging |
| Language Support | `src/lib/ai/parser.ts` | Nepali and Roman Nepali parsing |
| Location Data | `src/data/` | District, city and hospital information |
| Database | `src/lib/db.ts` | Data model and persistence improvements |
| Security | API routes and `src/lib/` | Validation, privacy and abuse prevention |
| Documentation | `README.md` and project documentation | User guides and technical explanations |
| Testing | `tests/` | Unit and integration tests |

### How to contribute a new feature

We encourage contributors to follow a modular development approach.

**1. Identify an improvement**

Check the existing GitHub issues and discussions to see whether the feature or bug has already been reported.

**2. Understand the existing implementation**

Before changing anything, understand the relevant page, API endpoint, library module, and tests.

**3. Implement the feature in the appropriate module**

Keep business logic separate from UI components.

For example, a new donor matching rule should belong in the blood logic or matching service rather than being duplicated inside multiple pages.

**4. Add or update tests**

New functionality should include appropriate tests, especially when it affects:

- Blood compatibility.
- Donor eligibility.
- Request status.
- Contact information privacy.
- Rate limiting.
- WhatsApp message parsing.

**5. Update documentation**

If your feature changes how users interact with RagatLive, update the relevant documentation.

**6. Submit a Pull Request**

Describe:

- What you changed.
- Why the change is needed.
- Which files or modules were affected.
- How the feature was tested.
- Screenshots for significant UI changes.

### Contribution principles

We ask contributors to follow these principles:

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

## 🧪 Important Development Rules

Some parts of RagatLive directly affect emergency communication and personal information. Changes to these modules require particular care.

### Blood compatibility

`src/lib/blood-logic.ts` is the central location for blood group compatibility and donation cooldown calculations.

Do not implement separate compatibility rules in frontend components or API handlers.

Any change must be supported by tests.

Compatibility information in RagatLive is intended for preliminary donor matching. Actual transfusion suitability must always be confirmed by qualified medical professionals and appropriate blood-bank testing.

### Message parsing

`src/lib/ai/parser.ts` uses deterministic, rule-based parsing.

This is intentional: the existing parser does not require paid AI API calls.

New language patterns should be implemented in the parser and return the established `ParsedMessage` structure.

The parser is also the extension point for any future alternative extraction engine.

### Database operations

`src/lib/db.ts` is the central persistence module.

Keep database operations consistent with the existing schema and avoid introducing duplicate database access patterns throughout the application.

Schema evolution should use proper migration tooling as the project develops.

### Privacy and request status

Contact information must not be exposed after a request becomes fulfilled, cancelled, or expired.

Any feature that reads, displays, or exports personal information must preserve the existing privacy rules.

### Donor notifications

'src/lib/alerts.ts' is responsible for matching eligible donors and preventing duplicate alerts.

New notification features must respect donor availability, compatibility, cooldowns, and approved WhatsApp messaging requirements.
