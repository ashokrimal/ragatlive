# GitHub Copilot instructions for RagatLive

Read [AGENTS.md](../AGENTS.md) first. It has the issue-first workflow, the branch rule and the full project map. This file adds the context Copilot needs to build, test and document a change.

## What this project is

RagatLive is a zero-login blood donation coordination app for Nepal. People post a blood request, compatible donors nearby get an alert, and contact details are hidden when the request closes. The website and the WhatsApp, Telegram and Discord bots share one backend.

## Commands

Run these from the repository root:

- `npm ci` — install from the lockfile. Use npm only.
- `npm run dev` — start the local site on port 3000.
- `npm run typegen` — write `next-env.d.ts` when it is missing.
- `npm run typecheck` — TypeScript check. Must pass.
- `npm test` — unit and jsdom tests. DB tests need `TEST_DATABASE_URL`.
- `npm run build` — production build. Must pass.

## Architecture

- `src/app/` — Next.js pages and API routes.
- `src/app/api/` — API handlers.
- `src/components/` — shared client and server components.
- `src/features/` — bot transports and parsers for WhatsApp, Telegram and Discord.
- `src/server/` — database client, one repository per table, alerts, auth, rate limits and retention.
- `src/shared/` — blood compatibility, eligibility, i18n, contributor rules and shared types.
- `src/data/` — Nepal district, city and hospital data.
- `migrations/` — versioned SQL. `src/server/db/schema.ts` holds the runtime DDL. Keep the two byte-identical.
- `tests/` — unit tests and DB-backed `*.db.test.ts` files.
- `docs/` — technical guides. `DEVELOPERS.md` has the full reference.

## Coding rules

- Use TypeScript. Keep the existing module boundaries.
- Put business rules in `src/shared/` or `src/server/`. Do not copy them into a page, route or bot handler.
- Blood compatibility and the 90-day cooldown live in `src/shared/blood-logic.ts`. Add tests for every change.
- Put every user-facing string in `src/shared/i18n/locales/en.ts`. Do not hard-code English in a component.
- English is the source language. Missing Nepali falls back to English. Do not block a correct code pull request for missing Nepali; report it with `npm run i18n:pending` and a `translation` issue. A hard-coded English string is still a code issue.
- Preserve privacy: contact details must not be exposed once a request is fulfilled, cancelled or expired.
- Donor alerts must respect availability, compatibility, cooldown and duplicate-alert protection.
- Keep the app usable on slow mobile networks. Do not add a heavy dependency for a small feature.
- Do not commit `.env.local`, API keys, tokens, passwords or real patient or donor data.
- Do not upgrade dependencies unless the issue asks for it.

## Documentation layout

Change docs in the same pull request as the code:

- `README.md` — user-facing overview. Keep it simple.
- `DEVELOPERS.md` — setup, environment variables, architecture, API and deployment.
- `CONTRIBUTING.md` — workflow and coding conventions.
- `docs/README.md` — documentation index. Add every new guide here.
- `docs/adding-a-language.md` — language work.
- `docs/extending-features.md` — new page, route, bot channel, cron job, table, env var or test.
- `docs/whatsapp-setup.md` — Meta and WhatsApp setup.
- `docs/team.md` — roles and how to join.
- `docs/reference.md` — original blueprint, not current behaviour.
- `ACCESSIBILITY.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md` — cross-cutting rules.

Update the “Last reviewed” date at the bottom of the page you change. Keep pages short. Link to code instead of copying it. Do not create a new top-level guide when an existing page covers the topic.

## Workflow

1. Open or find an issue before writing code. State the problem, the proposed change, acceptance criteria and the files involved.
2. Work on one issue and one branch named `ashokrimal/<name>`.
3. Read the existing code and tests before you change anything.
4. Make the smallest focused change. Add tests for business logic.
5. Run `npm run typecheck`, `npm test` and `npm run build`.
6. Open a pull request against `main` with the template. Say what changed, why, the files, how you tested it, and add a screenshot for a visible UI change.
7. Ask for review. Privacy, security, blood-rule and donor-alert changes need two reviews.

Do not merge your own pull request. Do not change repository settings, secrets or production data unless the issue explicitly asks for it.
