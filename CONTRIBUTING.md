# Contributing to RagatLive

Thank you for considering a contribution. RagatLive is a community-maintained, open-source project and every contribution — code, documentation, translation, testing, or feedback — is valued.

## Getting started

1. Fork the repository and clone your fork.
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env.local` and fill in the values you need. Never commit `.env.local` or any secret.
4. Start the development server: `npm run dev`
5. (Optional) Start a local PostgreSQL instance: `docker compose up -d` and set `TEST_DATABASE_URL`.

## Development workflow

1. Create a branch from `main`: `git checkout -b feat/your-change`
2. Make your changes in the appropriate module (see the README's directory overview).
3. Add or update tests for any change to business logic.
4. Run the checks before submitting:
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
5. Commit with a clear, descriptive message.
6. Open a pull request against `main`.

## Coding conventions

- TypeScript throughout; keep `npm run typecheck` green.
- Keep business logic in `src/lib/` (e.g. `blood-logic.ts`, `db.ts`, `alerts.ts`); keep UI in `src/app/` and `src/components/`.
- Do not duplicate blood-compatibility or privacy rules; extend the central modules.
- Preserve the existing privacy guarantees: contact information must not be exposed once a request is no longer `ACTIVE`.
- Keep the app usable on low-bandwidth mobile networks; avoid heavy dependencies.

## Tests

- Unit tests live in `tests/` and run with `npm test`.
- DB-backed tests (files ending in `.db.test.ts`) require `TEST_DATABASE_URL` pointing at a PostgreSQL instance.
- Add tests for changes to blood compatibility, donor eligibility, request status, contact privacy, rate limiting, or WhatsApp parsing.

## Privacy and safety

- Never commit API keys, tokens, passwords, or private data.
- Never expose donor or requester contact information.
- Report security issues privately (see `SECURITY.md`) rather than in public issues.

## Reporting issues

Open a GitHub issue with a clear description, steps to reproduce, expected behavior, and screenshots where relevant. Never include real patient information, donor phone numbers, access tokens, or other private data.

## Code of Conduct

By participating you agree to abide by the [Code of Conduct](CODE_OF_CONDUCT.md).
