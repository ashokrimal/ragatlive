## What this changes

<!-- A short description of the change. -->

## Why

<!-- The problem it solves, with a link to the issue it closes, e.g. "Closes #29". -->

## How it was tested

<!-- Commands you ran, and what you saw. Screenshots for visible UI changes. -->

- [ ] `npm run typecheck`
- [ ] `npm test` (note if DB-backed tests were skipped because `TEST_DATABASE_URL` was unset)
- [ ] `npm run build`
- [ ] `npm run i18n:pending` (missing Nepali is reported separately; it does not block this PR)
- [ ] Manual check in a browser, if the change is visible

## Privacy and safety

- [ ] No secrets, tokens, real patient information, donor phone numbers or private data are included.
- [ ] Contact details are still hidden once a request is fulfilled, cancelled or expired.
- [ ] Blood compatibility and eligibility rules live in `src/lib/blood-logic.ts`, not duplicated in UI or API handlers.
- [ ] Donor alerting still respects availability, cooldowns and duplicate-alert protection.

## Translations

- [ ] New user-facing text uses a key in `src/shared/i18n/locales/en.ts`, not hard-coded English.
- [ ] Missing Nepali is listed in a `translation` issue, or the `Pending translations` workflow will create it after merge.

## Scope

- [ ] The change is focused and easy to review.
- [ ] No unnecessary dependency, paid service or new external API was added.
- [ ] Documentation was updated if behaviour or setup changed.
