# Agent notes for RagatLive

GitHub Copilot also reads [.github/copilot-instructions.md](.github/copilot-instructions.md). Keep the two files in agreement.

## How an idea becomes work

1. **File it first.** Any bug found, improvement suggested or feature idea raised while
   working becomes a GitHub issue before any code is written — problem, proposed change,
   acceptance criteria, and the files involved. Use the shape of #38–#43.
2. **Then rank.** Before starting anything, order the open issues:
   1. correctness and security fixes — data loss, exposed contact details, a feature that
      silently does nothing (e.g. a donor who is registered but never alerted);
   2. work that unblocks other issues;
   3. refactors;
   4. new features.
3. **One issue at a time.** Work on a branch named `ashokrimal/<name>`, finish it (checks
   green, committed, PR open), and only then move to the next issue. Never fold a second
   issue into the same change.
4. **Say the order out loud.** Before starting, state which issue is next and why it is
   ahead of the others.

## Checks

`npm run typecheck`, `npm test` (DB tests need `TEST_DATABASE_URL`), `npm run build`.

## Project map

RagatLive is a Next.js 16 app with PostgreSQL, optional Upstash Redis, and three bot transports. Read [DEVELOPERS.md](DEVELOPERS.md) for setup, environment variables and the API reference.

- `src/app/` — pages and API routes. `src/app/api/` is the backend boundary.
- `src/components/` — shared client and server components.
- `src/features/` — WhatsApp, Telegram and Discord transports and parsers.
- `src/server/` — database, repositories, alerts, auth, rate limits and retention.
- `src/shared/` — blood rules, donor rules, i18n and shared types.
- `src/data/` — Nepal district, city and hospital data.
- `migrations/` and `src/server/db/schema.ts` — versioned SQL and the runtime DDL. Keep them byte-identical; a test checks this.
- `tests/` — unit tests and DB-backed tests ending in `.db.test.ts`.
- `docs/` — technical guides listed below.

## Coding rules

- TypeScript throughout. Keep `npm run typecheck` green.
- Put server logic in `src/server/`, shared rules in `src/shared/`, bot transports in `src/features/`, and UI in `src/app/` and `src/components/`.
- Do not copy blood-compatibility, eligibility or privacy rules into a page, route or bot handler. Extend the central module and add tests.
- Every user-facing string goes in `src/shared/i18n/locales/en.ts`. Do not hard-code English in a component.
- English is the source language. A contributor may add an English key without Nepali text. Missing Nepali falls back to English and is tracked in a separate `translation` issue. Translation never blocks a correct code pull request. Run `npm run i18n:pending` to list missing keys.
- Contact information must stay hidden once a request is fulfilled, cancelled or expired.
- Donor alerts must respect availability, blood compatibility, the 90-day cooldown and duplicate-alert protection.
- Keep the app usable on low-bandwidth mobile networks. Avoid heavy dependencies.
- Use npm and `package-lock.json`. Do not upgrade dependencies unless the issue asks for it.
- Add or update tests for business logic, blood rules, donor eligibility, request status, contact privacy, rate limits, parsing, bot links and interface languages.

## Documentation structure

- `README.md` — what the project does and how to use the site. Keep it user-facing.
- `DEVELOPERS.md` — setup, environment variables, architecture, API reference and deployment.
- `CONTRIBUTING.md` — contribution workflow, coding conventions and checks.
- `docs/README.md` — the documentation index. Add a new guide here.
- `docs/adding-a-language.md` — add or fix an interface language.
- `docs/extending-features.md` — add a page, API route, bot channel, cron job, table, environment variable or test.
- `docs/whatsapp-setup.md` — Meta app, token, app secret, webhook and alert templates.
- `docs/team.md` — roles, work rules, how to join and sponsorship.
- `docs/reference.md` — the original blueprint and data model, not a promise of current behaviour.
- `ACCESSIBILITY.md`, `SECURITY.md` and `CODE_OF_CONDUCT.md` — cross-cutting rules.

Change the matching doc in the same pull request as the code. Update the "Last reviewed" date at the bottom of the page you changed. Keep pages short and link to the code instead of copying it. Do not create a new top-level guide when an existing page already covers the topic.

## Translations are separate work

- A code change is complete when the English key exists and the code uses it.
- Missing Nepali is a translation task, not a code defect. Do not ask a contributor to write Nepali unless they offer to.
- Add or update the `translation` issue. The `Pending translations` workflow also creates one issue from `npm run i18n:pending` after a push to `main`.
- Still block a pull request when English is hard-coded instead of using a dictionary key, because a later translator cannot fix that from the locale file.

## Pull requests

Read [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md) before you open a pull request. One issue, one branch, one pull request. Use a branch named `ashokrimal/<name>`. State what changed, why, the files, and how you tested it. Add a screenshot for a visible UI change. Never commit a secret, a token, a password or real patient or donor data.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
