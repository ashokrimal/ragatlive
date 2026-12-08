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
