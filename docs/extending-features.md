# Extending RagatLive

This page lists the places where new work usually goes. Each section names the
files to touch and a short checklist. Read [adding-a-language.md](adding-a-language.md)
for translation work.

Before you start, read the rules in [AGENTS.md](../AGENTS.md) and
[CONTRIBUTING.md](../CONTRIBUTING.md): file an issue first, keep one change per
pull request, and run `npm run typecheck`, `npm test` and `npm run build`.

## Add a page

Pages use the Next.js App Router.

1. Create `src/app/<route>/page.tsx`.
2. Add `SiteHeader` and `SiteFooter` around the content, like
   `src/app/bots/page.tsx`.
3. Add the text to `src/shared/i18n/locales/en.ts` and `ne.ts` under a new
   section. Use `useLang()` in a client component, or pass strings from a server
   component.
4. Add the route to `src/app/sitemap.ts` and `src/app/robots.ts` when it is
   public.
5. Add a link in `src/components/SiteHeader.tsx` or `SiteFooter.tsx` if users
   must find it.
6. Add `export const metadata` with a title and description.
7. Add the route to `PAGES` in `tests/a11y.test.ts` so axe checks it.

Checklist:

- [ ] Page renders on a phone width.
- [ ] Text exists in every language.
- [ ] Sitemap and robots updated for a public page.
- [ ] No contact number is shown after a request closes.

## Add an API route

1. Create `src/app/api/<name>/route.ts`.
2. Validate the body with the existing helpers. Return `400` with a short
   English message; forms translate known messages.
3. Rate-limit public writes with `src/server/rate-limit.ts`.
4. Keep database queries in a repository under `src/server/db/repositories/`.
5. Never return a donor phone number or a closed request's contact number.
6. Add a test in `tests/`. Use a `.db.test.ts` name only when the test needs
   `TEST_DATABASE_URL`.

Checklist:

- [ ] Bad input returns `400`, not a crash.
- [ ] Public writes are rate-limited.
- [ ] Secrets stay on the server; no `NEXT_PUBLIC_` secret.
- [ ] Privacy rules hold for every status.

## Add a bot channel

The three current channels are WhatsApp, Telegram and Discord. The shared bot
brain is in `src/features/`; each transport has its own webhook.

1. Add the public link builder to `src/server/bot-links.ts`. Read only public
   values (a number, a username, an application id). Return `null` when the
   value is missing or invalid.
2. Add a card to `src/components/BotsPageClient.tsx` and the text to the `bots`
   section of both dictionaries.
3. Add the webhook route under `src/app/api/webhooks/<channel>/route.ts`.
   Verify the provider's signature or secret and fail closed when it is missing.
4. Reuse the shared handlers in `src/features/` instead of copying request
   logic.
5. Add the env vars to `.env.example` and the README table.
6. Add tests for the link builder and the signature check.

Checklist:

- [ ] Unsigned or unauthenticated calls are rejected.
- [ ] A retried delivery cannot create a second request.
- [ ] The `/bots` card shows "Not configured" when the env is missing.
- [ ] Commands match the other channels (`DONE`, `PAUSE`, `AVAILABLE`, `SCHEDULE`).

## Add a bot conversation

The three channels run the same conversations from one list in
[tests/bot-conversations.test.ts](../tests/bot-conversations.test.ts).

1. Add one row to `CONVERSATIONS` with the text a person types and the reply
   every channel must give.
2. Add the Discord slash command that carries the same message. Leave the row
   in `channels` out when a channel cannot express it (free text only).
3. Run `npm test`. A missing reply or a different answer fails the row.

The transport tests (`telegram.test.ts`, `discord.test.ts`) still cover the
signature check and message formatting. The shared list covers behaviour.

## Add a chat language to the parser

The bots understand free text through `src/features/whatsapp/parser/`. This is
separate from the interface language.

1. Add keywords and patterns for the new language.
2. Return the existing `ParsedMessage` shape. Do not add a second result type.
3. Add realistic messages to the parser tests.
4. Keep the rule-based path first; do not add a paid API call for a simple
   keyword.

## Add a cron job

1. Create `src/app/api/cron/<name>/route.ts`.
2. Use `src/server/auth/cron.ts` to check `CRON_SECRET`. Return `503` when the
   secret is missing and `401` when the caller is wrong.
3. Put the work in `src/server/` so a test can call it without HTTP.
4. Add the schedule to `vercel.json`.
5. Document the retention or cleanup rule in the README privacy section.

Checklist:

- [ ] Fails closed without `CRON_SECRET`.
- [ ] Safe to run twice.
- [ ] Deletes or hides only the data the rule allows.

## Add a database table or column

1. Change `src/server/db/schema.ts` (runtime source of truth).
2. Add the same SQL to a new file in `migrations/`. `tests/migrations.test.ts`
   compares the text, and `tests/migrations.db.test.ts` applies every file twice
   to a fresh database and compares the result with the runtime schema.
3. Use the next free number, in the form `00NN_short_name.sql`. No two files may
   share a number, because the files run in name order. Two pull requests that
   both add `0020` clash after merge, so one of them must renumber. A test fails
   on a duplicate number.
4. If the table uses Prisma, add its model to `prisma/schema.prisma` and run
   `npm run prisma:generate`.
5. Add a repository in `src/server/db/repositories/` and export it from
   `src/server/db/index.ts`.
6. Add a `.db.test.ts` test when the query has rules worth checking.
7. Update the data model section in [reference.md](reference.md) if the shape
   changed.

## Add an environment variable

1. Add it to `.env.example` with a comment.
2. Add it to the README table.
3. Read it on the server only, unless it is safe to publish.
4. Make the feature fail closed when the value is missing.
5. Add it to the deployment (Vercel → Project → Settings → Environment
   Variables) and redeploy.

## Add a test

- Unit tests live in `tests/` and run with `npm test`.
- Name a test `*.db.test.ts` only when it needs `TEST_DATABASE_URL`.
- A rule that lives in both `memory.ts` and the SQL repositories goes in
  `tests/store-parity.scenarios.ts`. One list then checks both stores.
- Test the rule, not the markup: blood compatibility, privacy, link building,
  parsing, retention.
- Add bot behaviour to `tests/bot-conversations.test.ts` so every channel is
  checked by the same row.
- `tests/a11y.test.ts` starts its own dev server and runs axe on the public
  pages. Add a new public page to its `PAGES` list.
- Keep tests fast and deterministic. Do not call real external services.

## Update the docs

- Code and docs change in the same pull request.
- Add a new section here when you add an extension point.
- Update [docs/README.md](README.md) when you add a page.
- Update the "Last reviewed" date at the bottom of the page you changed.

---

Last reviewed: 2026-12-12
