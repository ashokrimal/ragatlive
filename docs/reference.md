# Project Blueprint: RagatLive (Open-Source Blood Donation & Live Status Network)

> **Purpose of This Document:** This file is the single source of truth for human developers and AI coding assistants. It defines the product vision, architecture, UI/UX layout, WhatsApp + Web synchronization workflows, AI message parsing rules, tech stack, and phased execution roadmap. Every pull request, prompt, or feature must align with the principles in this specification.

---

## 1. Vision & Core Problem Statement

### 1.1 The Real-World Friction (Nepal & South Asia)
During medical emergencies in Nepal and across South Asia, families urgently post blood requests across WhatsApp groups, Viber, and Facebook. Because these messages are static text forwards:
1. **No Live Status:** People continue calling the patient's family hours after blood has already been arranged, causing severe distress.
2. **Fragmented Discovery:** Voluntary donors do not know which local hospital needs their exact blood type right now.
3. **High Friction:** Stressed relatives at hospital gates will not download a heavy app, create an account, or verify an email address.

### 1.2 Our Solution
**RagatLive** is a zero-login, open-source emergency blood coordination platform built around **WhatsApp + Web Real-Time Synchronization**:
* **Omnichannel Entry:** Users can register as donors, post blood requests, or mark requests as fulfilled via **either WhatsApp chat OR a fast mobile-first web app**.
* **Live-Sync Share Links:** Every blood request generates a short, human-readable URL (e.g., `ragat.live/r/482`) and a pre-formatted WhatsApp share message.
* **Instant Fulfilled Lock:** When the requester replies `"DONE"` / `"FOUND"` on WhatsApp—or taps **"Mark Fulfilled"** on the web—the web page immediately updates to **FULFILLED**, masks the family's phone number, and halts further donor pings.

### 1.3 Non-Negotiable Product Principles
1. **Zero-Friction First:** No passwords, no mandatory app installs, no multi-step onboarding. Phone number + WhatsApp verification is the sole identity layer.
2. **Low-Bandwidth & Mobile-First:** Must load in `< 1.5s` on 3G/4G connections in Nepal (e.g., NTC/Ncell networks).
3. **Multilingual by Default:** Seamless support for **English**, **Nepali (Devanagari)**, and **Roman Nepali** (e.g., *"O+ ragat chahiyo Lumbini Hospital Butwal urgent"*).
4. **Privacy & Anti-Spam:** Never expose donor phone numbers publicly. Hide phone numbers immediately once a request is fulfilled or expired. Enforce a 90-day cooldown after a donor donates.
5. **Open-Source & Self-Hostable:** Licensed under **MIT** so local youth clubs, Red Cross chapters, hospitals, and developers across South Asia can deploy regional instances easily.

---

## 2. System Architecture & Tech Stack

### 2.1 Recommended Stack (Low Cost, High Reliability, AI-Friendly)
| Layer | Tool / Service | Why It Was Chosen |
| :--- | :--- | :--- |
| **Frontend & API** | **Next.js (App Router) + TypeScript** | Unified full-stack codebase; Server-Side Rendering (SSR) gives instant OpenGraph preview cards when links are shared on WhatsApp. |
| **Styling & UI** | **Tailwind CSS + Lucide Icons** | Lightweight bundle, clean responsive utility classes, high-contrast emergency UI. |
| **Database & Realtime** | **PostgreSQL (Supabase or Neon)** | Relational integrity for blood compatibility matching + real-time subscriptions so open request pages update live without page refresh. |
| **ORM** | **Prisma or Drizzle ORM** | Type-safe schema definitions that AI coding agents can read and migrate reliably. |
| **Messaging Channel** | **Meta WhatsApp Cloud API** | Official, reliable webhook integration; free incoming user-initiated messages and free service window replies. |
| **AI NLP Parser** | **Gemini Flash / OpenAI `gpt-4o-mini` (Structured Outputs)** | Fast, ultra-cheap extraction of messy Nepali/Roman-Nepali/English messages into strict JSON schemas. |
| **Hosting & Cron** | **Vercel + Upstash QStash (or pg_cron)** | Zero-DevOps deployment, edge caching, and scheduled jobs for auto-expiring stale requests after 24 hours. |

### 2.2 High-Level Data Flow
```text
[User on WhatsApp] ──(Webhook POST)──┐
                                     ▼
                            [Next.js API Layer] ──► [AI Structured Parser (JSON)]
                                     │
                                     ▼
[User on Web App]  ──(REST / RPC)──► [PostgreSQL DB (Requests, Donors, Logs)]
                                     │
                    ┌────────────────┴────────────────┐
                    ▼                                 ▼
     [Live Web Page (ragat.live/r/:code)]   [WhatsApp Outbound Reply / Alerts]
```

---

## 3. Repository Structure

Organize the repository so any developer or AI assistant can navigate immediately:

```text
ragatlive/
├── blooddonation.md              # THIS FILE: Master architectural & AI guide
├── README.md                     # Quickstart, local setup, and open-source contribution guide
├── LICENSE                       # MIT License
├── .env.example                  # Required environment variables template
├── prisma/
│   ├── schema.prisma             # Database models (Request, Donor, District, MessageLog)
│   └── seed.ts                   # Seed data: Nepal's 77 districts, major hospitals, sample requests
├── src/
│   ├── app/
│   │   ├── page.tsx              # Home: Live Blood Request Board + Emergency Post CTA
│   │   ├── r/[code]/page.tsx     # Live Shareable Request Page (Dynamic OG tags + Realtime status)
│   │   ├── donor/page.tsx        # Donor Registration & Availability Toggle
│   │   └── api/
│   │       ├── webhooks/whatsapp/route.ts  # Meta WhatsApp verification (GET) & events (POST)
│   │       ├── requests/route.ts           # Create & filter blood requests
│   │       ├── requests/[code]/route.ts    # Update status (FULFILLED / CANCELLED)
│   │       ├── donors/route.ts             # Register / update donor profile
│   │       └── cron/expire/route.ts        # Auto-expire requests older than 24h
│   ├── components/
│   │   ├── RequestCard.tsx       # High-contrast card with blood badge, hospital, status, share btn
│   │   ├── StatusBanner.tsx      # Realtime ACTIVE vs FULFILLED banner
│   │   ├── QuickRequestForm.tsx  # 4-field emergency request form
│   │   ├── DonorForm.tsx         # Simple donor registration form
│   │   └── FilterBar.tsx         # Filter by District/City, Blood Group, Urgency
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── parser.ts         # LLM intent & entity extraction (English/Nepali/Roman Nepali)
│   │   │   └── prompts.ts        # System prompts & strict JSON schemas
│   │   ├── whatsapp/
│   │   │   ├── client.ts         # Send text, interactive buttons, and share links via Cloud API
│   │   │   └── handlers.ts       # State machine for incoming WhatsApp intents
│   │   ├── blood-logic.ts        # ABO/Rh compatibility matrix & 90-day cooldown logic
│   │   └── utils.ts              # Short code generator, phone normalization (+977), formatters
│   └── data/
│       └── nepal-locations.ts    # Provinces, Districts, Major Cities & Hospitals list
└── tests/
    ├── parser.test.ts            # Unit tests for Roman Nepali / Nepali / English AI parsing
    └── blood-logic.test.ts       # Unit tests for blood compatibility rules
```

---

## 4. Database Schema Design

### 4.1 Core Tables

1. **`blood_requests`**
   * `id`: `UUID` (Primary Key)
   * `short_code`: `VARCHAR(8)` (Unique, indexed, e.g., `R482` — used in `ragat.live/r/R482`)
   * `blood_group`: `ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')`
   * `units_needed`: `INT` (Default `1`)
   * `urgency`: `ENUM('CRITICAL', 'URGENT', 'NORMAL')` (Default `'URGENT'`)
   * `patient_name`: `VARCHAR(100)` (Optional, for hospital verification)
   * `hospital_name`: `VARCHAR(150)` (e.g., *"Lumbini Provincial Hospital"*)
   * `city`: `VARCHAR(100)` (e.g., *"Butwal"*, *"Kathmandu"*, *"Pokhara"*)
   * `district`: `VARCHAR(100)` (e.g., *"Rupandehi"*, *"Kathmandu"*)
   * `contact_phone`: `VARCHAR(20)` (Normalized E.164 format, e.g., `+97798XXXXXXXX`)
   * `requester_wa_id`: `VARCHAR(30)` (WhatsApp ID for instant sync & verification)
   * `status`: `ENUM('ACTIVE', 'FULFILLED', 'EXPIRED', 'CANCELLED')` (Default `'ACTIVE'`)
   * `source`: `ENUM('WHATSAPP', 'WEB')`
   * `notes`: `TEXT` (Optional, e.g., *"Platelets / PRP needed for surgery"*)
   * `created_at`: `TIMESTAMP`
   * `fulfilled_at`: `TIMESTAMP` (Nullable)
   * `expires_at`: `TIMESTAMP` (Default `created_at + 24 hours`)

2. **`donors`**
   * `id`: `UUID` (Primary Key)
   * `name`: `VARCHAR(100)`
   * `blood_group`: `ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')`
   * `phone`: `VARCHAR(20)` (Unique, normalized E.164)
   * `wa_id`: `VARCHAR(30)` (Unique)
   * `city`: `VARCHAR(100)`
   * `district`: `VARCHAR(100)`
   * `is_available`: `BOOLEAN` (Default `true`)
   * `last_donated_at`: `TIMESTAMP` (Nullable — if `< 90 days`, donor is excluded from alerts)
   * `created_at`: `TIMESTAMP`

3. **`whatsapp_sessions`** (Lightweight conversational state for multi-turn clarification)
   * `wa_id`: `VARCHAR(30)` (Primary Key)
   * `current_intent`: `VARCHAR(50)` (e.g., `'CREATE_REQUEST'`, `'REGISTER_DONOR'`, `'IDLE'`)
   * `draft_payload`: `JSONB` (Stores partially extracted fields while asking follow-up questions)
   * `updated_at`: `TIMESTAMP`

---

## 5. Design & UI/UX Layout Specification

### 5.1 Visual Identity & Accessibility
* **Color Palette:**
  * Primary Emergency Red: `#DC2626` (High contrast against white `#FFFFFF` and soft slate `#F8FAFC`)
  * Fulfilled / Safe Green: `#16A34A` (Used prominently when a request is closed)
  * Text Primary: `#0F172A` (Never light gray for critical hospital/phone details)
* **Typography:** Clean sans-serif (`Inter` + `Noto Sans Devanagari` for crisp Nepali script rendering).
* **Mobile-First Thumb Zone:** Primary action buttons (`Post Blood Request`, `Call Family`, `Share on WhatsApp`, `Mark Fulfilled`) must be full-width (`min-height: 48px`) on mobile screens.

### 5.2 Key Screens & Wireframes

#### Screen A: Home / Live Board (`/`)
```text
+-------------------------------------------------------+
| [Drop Icon] RagatLive   [+ Need Blood] [Be a Donor]   |
+-------------------------------------------------------+
| HERO: Real-time Blood Requests across Nepal           |
| "Post via Web or WhatsApp. Status updates live."      |
| [ WhatsApp Bot Link: Message +977-98XXXXXXXX ]        |
+-------------------------------------------------------+
| FILTER BAR:                                           |
| [ All Districts v ] [ Blood Group: All v ] [ Active ] |
+-------------------------------------------------------+
| REQUEST CARD (ACTIVE):                                |
| +---------------------------------------------------+ |
| | [ O+ ]  CRITICAL  •  12 mins ago          [ACTIVE]| |
| | Lumbini Provincial Hospital, Butwal (Rupandehi)   | |
| | Needed: 2 Units  |  Note: Emergency Surgery       | |
| | [ Call +977-98XXXXXXX ]  [ Share Live Link (WA) ] | |
| +---------------------------------------------------+ |
|                                                       |
| REQUEST CARD (FULFILLED):                             |
| +---------------------------------------------------+ |
| | [ B+ ]  Fulfilled 1 hr ago             [FULFILLED]| |
| | Bir Hospital, Kathmandu (Kathmandu)               | |
| | Contact hidden — Thank you to all donors!         | |
| +---------------------------------------------------+ |
+-------------------------------------------------------+
```

#### Screen B: Live Shareable Request Page (`/r/[code]`)
* **Purpose:** The exact link shared in WhatsApp groups.
* **Dynamic OpenGraph Meta Tags:** When pasted into WhatsApp, the link preview dynamically renders:
  * *If Active:* `URGENT: O+ Blood Needed at Lumbini Provincial Hospital, Butwal`
  * *If Fulfilled:* `[FULFILLED] O+ Blood Request in Butwal is Complete`
* **Realtime Behavior:** Uses Supabase Realtime / polling (`10s`) so if someone opens the link while the family marks it `DONE` on WhatsApp, the red banner flips to green **FULFILLED** live on screen and hides the phone number.
* **Owner Control:** Includes a **"Mark as fulfilled"** button. Closing needs the close token from the private link returned when the request was posted (or `DONE` / `CANCEL` from the bot chat that posted it). A public link has no token and cannot close a request.

---

## 6. Omnichannel Workflows (WhatsApp + Web Sync)

### 6.1 Workflow 1: Creating a Request via WhatsApp
1. **User sends message:** *"Urgent need AB- blood 2 pints at Grande Hospital Kathmandu contact 9841234567"* (or in Roman Nepali: *"Grande hospital kathmandu ma AB- ragat chahiyo urgent 9841234567"*).
2. **AI Parser extracts structured JSON:**
   ```json
   {
     "intent": "CREATE_REQUEST",
     "blood_group": "AB-",
     "units_needed": 2,
     "hospital_name": "Grande International Hospital",
     "city": "Kathmandu",
     "district": "Kathmandu",
     "contact_phone": "+9779841234567",
     "urgency": "CRITICAL",
     "missing_fields": []
   }
   ```
3. **Missing Field Check:** If `blood_group` or `city/hospital` is missing, the bot asks **one concise question** (e.g., *"Which blood group and hospital/city is needed?"*) and saves state in `whatsapp_sessions`.
4. **Confirmation & Publishing:**
   * Record is inserted into `blood_requests` with `short_code = "R482"`.
   * Bot replies with:
     * Live status link: `https://ragat.live/r/R482`
     * Pre-formatted forwardable message for WhatsApp groups.
     * Interactive WhatsApp Reply Button: **`[ Mark Done / Fulfilled ]`**.

### 6.2 Workflow 2: Marking Fulfilled (Bidirectional Sync)
* **Path A (Via WhatsApp):**
  * Requester taps the **`[ Mark Done / Fulfilled ]`** button or replies `"done"`, `"found"`, `"milisakyo"`, or `"bhayo"`.
  * Webhook matches `requester_wa_id` to their active request, updates `status = 'FULFILLED'`, sets `fulfilled_at = NOW()`, and replies: *"Thank you! Your request R482 is now marked FULFILLED on the website and your phone number has been hidden."*
* **Path B (Via Web App):**
  * Requester opens the private close link returned when posting (`https://ragat.live/r/R482?token=...`), taps **"Mark as fulfilled"**, and confirms.
  * Old rows created before close tokens (`close_token_hash` is null) cannot be closed from the public page. An admin can close them from `/admin/operations`, and the chat bot that posted the request can still use `DONE` or `/done`.
  * Database updates `status = 'FULFILLED'`, and the bot sends a confirmation message to the requester's WhatsApp.

### 6.3 Workflow 3: Donor Registration & Smart Matching
1. **Registration:** User fills out `/donor` on the web OR sends *"Register donor O+ Butwal"* on WhatsApp.
2. **Matching Rule:** When a new `ACTIVE` request is created in `district = X` for `blood_group = Y`:
   * Query `donors` where `district = X`, `is_available = true`, `blood_group IN compatible_donors(Y)`, and `(last_donated_at IS NULL OR last_donated_at < NOW() - INTERVAL '90 days')`.
   * Send a single non-intrusive WhatsApp alert (within free service window or opt-in utility template) with a direct link to `ragat.live/r/[code]`.

---

## 7. AI Integration Specification

### 7.1 AI Parser System Prompt (`src/features/whatsapp/parser/`)
> **Prompt Guidelines for AI Coding Agents:**
> * Always use **Structured Outputs (JSON Schema)** so the LLM never returns conversational prose to the backend parser.
> * Normalize Nepali city/district names (e.g., `"KTM"` -> `"Kathmandu"`, `"BTL"` -> `"Butwal"`, `"PKR"` -> `"Pokhara"`, `"BRT"` -> `"Biratnagar"`, `"BHR"` -> `"Bhairahawa"`).
> * Recognize Roman Nepali keywords:
>   * Request triggers: `chahiyo`, `lagyo`, `urgent`, `ragat`, `blood`, `need`, `emergency`.
>   * Fulfilled triggers: `done`, `found`, `milisakyo`, `bhetiyo`, `bhayo`, `close`, `cancel`.
>   * Donor triggers: `donor`, `donate`, `dina chahanchu`, `register`.

### 7.2 Cost & Latency Guardrails
* **Rule-First Fast Path:** Before calling the LLM, run a lightweight regex check for exact keywords like `"DONE"`, `"FULFILLED"`, or `"STOP"` on active sessions—handling these in `< 5ms` with `$0` AI cost.
* **Model Selection:** Use a fast, low-cost model (`gemini-2.5-flash` or `gpt-4o-mini`) with `temperature: 0` for deterministic entity extraction.

---

## 8. Phased Roadmap & Next Steps for AI / Developers

AI coding assistants working on this repository should execute tasks strictly in this order:

### Phase 1: Foundation & Live Web Board (Days 1–2)
- [ ] Initialize Next.js (TypeScript, Tailwind CSS, App Router) and Prisma schema.
- [ ] Seed `nepal-locations.ts` with all 7 provinces, 77 districts, and major hospitals.
- [ ] Build `/` (Live Board with filters) and `/r/[code]` (Shareable Live Status Page with dynamic OpenGraph preview).
- [ ] Build `QuickRequestForm.tsx` and `/api/requests` endpoints (`POST`, `GET`, `PATCH` for status updates).

### Phase 2: AI NLP Parser & Blood Compatibility Engine (Day 3)
- [ ] Implement `src/shared/blood-logic.ts` (ABO/Rh donor compatibility table + 90-day cooldown calculator).
- [ ] Implement `src/features/whatsapp/parser/` with structured JSON output for English, Nepali, and Roman Nepali messages.
- [ ] Write unit tests in `tests/parser.test.ts` covering at least 15 realistic Nepalese emergency messages.

### Phase 3: WhatsApp Cloud API Bidirectional Sync (Days 4–5)
- [ ] Create `/api/webhooks/whatsapp/route.ts` handling Meta webhook verification (`hub.challenge`) and incoming messages.
- [ ] Wire up `CREATE_REQUEST`, `MARK_FULFILLED`, and `REGISTER_DONOR` handlers to the same database service used by the web app.
- [ ] Implement interactive WhatsApp Reply Buttons (`Mark Done`) and click-to-share `wa.me` links.

### Phase 4: Hardening, Privacy & Open-Source Release (Days 6–7)
- [ ] Add rate limiting (Upstash Redis or in-memory IP/phone limiter) to prevent spam requests.
- [ ] Implement `/api/cron/expire` to auto-expire unfulfilled requests after 24 hours and hide contact numbers.
- [ ] Add `README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, and `docker-compose.yml` for local PostgreSQL setup.

---

## 9. Definition of Done (Quality Checklist)
Before marking any feature complete, verify:
1. **No Broken Sync:** Updating a request status on WhatsApp reflects on `/r/[code]` within 5 seconds, and vice versa.
2. **Privacy Intact:** `contact_phone` is returned as `null` or masked (`+977-98****67`) by the API whenever `status !== 'ACTIVE'`.
3. **Resilient Parsing:** Messy inputs like *"O pos ragat chahiyo butwal hospital ma"* parse cleanly without crashing.
4. **Zero-Login Usability:** A user can post a request or register as a donor in under 30 seconds without creating an account.