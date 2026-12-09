# Agent notes for RagatLive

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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
