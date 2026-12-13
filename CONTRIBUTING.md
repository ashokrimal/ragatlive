# Contributing to RagatLive

Thank you for considering a contribution. RagatLive is a community-maintained, open-source project and every contribution — code, documentation, translation, testing, or feedback — is valued.

Running the project, or need the environment variables, architecture and API
reference? Start with [DEVELOPERS.md](DEVELOPERS.md). This page covers the
workflow and the coding rules.

## Getting started

1. Fork the repository and clone your fork.
2. Install dependencies from the lockfile: `npm ci` (npm is the only supported package manager; `package-lock.json` is the source of truth)
3. Copy `.env.example` to `.env.local` and fill in the values you need. Never commit `.env.local` or any secret.
4. Start the development server: `npm run dev`
5. (Optional) Run the database tests: `npm run test:db`. It starts the
   PostgreSQL service in `docker-compose.yml`, sets `TEST_DATABASE_URL` and runs
   the `*.db.test.ts` files.

## Joining the team

You do not need to code to help. The project needs bot maintainers, designers,
writers, translators, social media and community helpers, nonprofit advisors and
sponsors.

1. Read [docs/team.md](docs/team.md) and pick a role.
2. Open the [volunteer form](https://github.com/ashokrimal/ragatlive/issues/new?template=volunteer.yml).
3. A maintainer answers and helps you find a first task.

The WhatsApp bot has its own step-by-step guide:
[docs/whatsapp-setup.md](docs/whatsapp-setup.md).

## Development workflow

1. Find or open an issue, then comment that you are working on it. One issue,
   one pull request. This stops two people from changing the same area at once.
2. Create a branch from `main`: `git checkout -b feat/your-change`
3. Make your changes in the appropriate module (see the README's directory overview).
4. Add or update tests for any change to business logic.
5. Open the pull request as a draft early when the change is large, so others
   can see the direction.
6. Ask one other person to review. Privacy, security, blood rules and donor
   alert changes need two reviews.
7. Run the checks before submitting:
   - `npm run typegen` (writes `next-env.d.ts`; only needed if it is missing)
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
   - `npm run i18n:pending` (report missing translations; do not fail the PR for them)

   Or run `npm run verify`: it removes a stale `.next`, generates the Prisma
   client, runs typecheck and the suite, and names each test file that skipped
   and why.
8. Commit with a clear, descriptive message.
9. Open a pull request against `main` and answer the review comments.

## Coding conventions

- TypeScript throughout; keep `npm run typecheck` green.
- Keep server logic in `src/server/` (database, repositories, alerts, auth), shared rules in `src/shared/` (blood logic, i18n), and bot transports in `src/features/`; keep UI in `src/app/` and `src/components/`.
- Do not duplicate blood-compatibility or privacy rules; extend the central modules.
- Every user-facing string goes in `src/shared/i18n/locales/en.ts`. Do not hard-code English in a component.
- English is the source language. You may add an English key without Nepali text. Missing Nepali falls back to English and is tracked as translation work, not as a code review blocker.
- Preserve the existing privacy guarantees: contact information must not be exposed once a request is no longer `ACTIVE`.
- Keep the app usable on low-bandwidth mobile networks; avoid heavy dependencies.

## Translations and documentation

- To add or fix an interface language, follow
  [docs/adding-a-language.md](docs/adding-a-language.md). A new language needs
  one dictionary file, one registry entry and one line in the source map.
- English is required. Nepali is optional in a code pull request. A missing
  Nepali key falls back to English, and `npm run i18n:pending` lists every key
  that still needs translation.
- Do not block a correct code pull request because the contributor cannot write
  Nepali. Open or update an issue with the `translation` label instead. The
  `Pending translations` workflow also maintains one tracking issue after
  changes land on `main`.
- `tests/i18n.test.ts` checks that translated files have no extra keys, no empty
  values and matching placeholders. It allows missing keys so translation can
  happen in a separate pull request.
- To add a page, API route, bot channel, cron job, database table or env var,
  follow [docs/extending-features.md](docs/extending-features.md).
- Change the docs in the same pull request as the code, and update the
  "Last reviewed" date in the page you touched.

## Tests

- Unit tests live in `tests/` and run with `npm test`.
- DB-backed tests (files ending in `.db.test.ts`) require `TEST_DATABASE_URL` pointing at a PostgreSQL instance.
- Add tests for changes to blood compatibility, donor eligibility, request status, contact privacy, rate limiting, WhatsApp parsing, bot links or interface languages.

## Checking a pull request from a fork

A workflow from a fork does not start until a maintainer approves it, so some pull requests wait a long time for a `ci` run. When you need the result now:

1. Open **Actions → Verify a PR on demand → Run workflow**.
2. Paste the full 40-character head SHA of the pull request.
3. The job runs typecheck, `npm test` and the Postgres half, then posts a comment on the pull request with the counts and a link to the log.

Only maintainers can start it. The job that runs the fork code holds a read-only token; a second job, which checks out nothing, posts the comment.

## Privacy and safety

- Never commit API keys, tokens, passwords, or private data.
- Never expose donor or requester contact information.
- Report security issues privately (see [SECURITY.md](SECURITY.md)) rather than in public issues.

## Reporting issues

Open a GitHub issue with a clear description, steps to reproduce, expected behavior, and screenshots where relevant. The bug report and feature request templates ask for the details that make an issue actionable. Never include real patient information, donor phone numbers, access tokens, or other private data.

Security problems do not belong in an issue: report them privately as described in [SECURITY.md](SECURITY.md).

## Code of Conduct

By participating you agree to abide by the [Code of Conduct](CODE_OF_CONDUCT.md).
