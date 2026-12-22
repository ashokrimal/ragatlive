# Technical readiness and limits

Last reviewed: 2026-12-22

This is the developer-facing list that used to sit on the public
`/limitations` page. The public page keeps only plain facts for families.

## What is limited

- **Phone verification needs a provider.** SMS codes need an SMS provider.
  Telegram and WhatsApp verification can check a number when those bots are
  configured. If no provider is configured, a code may not arrive.
- **Email alerts need a real sending domain.** Email delivery is tested, but it
  has not run at scale on a real mail domain.
- **Bots are in beta.** WhatsApp, Telegram and Discord work in beta. A channel
  can be offline on a given deployment and may answer late or not at all.
  WhatsApp end-to-end testing still waits for Meta credentials (#21).
- **Accessibility is not fully audited.** Automated checks cover fixed colour
  tokens and public page structure. A manual device pass with screen readers
  and 200% zoom is tracked in issues #629 and #630.
- **Live updates need a network connection.** The site does not work fully
  offline. Typed request and donor form values are saved as a draft on the
  device for 24 hours. A request saved offline is queued on the device, sent
  again after reconnect, and expires after 24 hours.
- **No live hospital inventory link.** RagatLive does not show live blood-bank
  stock. Call the bank to confirm units.
- **Temporary store only for local work.** Production requires PostgreSQL and
  fails at boot without it. Local development and tests may use the in-memory
  store, and data disappears when that process restarts.

## What is not ready

- **Backup and restore drill.** Backup scripts and a restore runbook exist in
  [backups.md](backups.md), but the recorded restore drill is still pending.
- **Monitoring and alerting.** `/api/health` reports app and database status,
  configuration and failed-alert counts. Failed outbound alerts are visible on
  `/admin/alerts` and `/admin/ops`, and the monitoring cron sends a failed-alert
  notification and a daily summary when a webhook URL is configured. An
  external uptime check on `/api/health` is still recommended.
- **Legal and financial form.** The project has no registered legal entity,
  privacy officer or funding structure yet (#135).
- **Manual accessibility check.** Issues #629 and #630 need a person with real
  devices and assistive technology.

## What is ready

- **PostgreSQL database.** Production requires PostgreSQL (#127).
- **Admin sign-in.** Admin access uses approved email accounts with signed
  session cookies. Admin actions are written to PostgreSQL and read from there
  on the audit page (#129).
- **End-to-end browser tests.** Playwright tests cover the home, request, donor
  and smoke journeys in CI (#131).

## Checklist before presenting a deployment as production

- [x] PostgreSQL database
- [ ] SMS or bot provider for phone checks
- [ ] Email sender on a real domain
- [ ] Approved WhatsApp template
- [ ] Uptime, error and failed-message monitoring (built-in checks exist; connect an external uptime monitor)
- [ ] Scheduled backups and a restore test (backup scripts exist; the recorded restore drill is still pending)
- [ ] Legal entity and privacy contact (#135)
- [x] Durable admin audit log
- [x] End-to-end browser tests
- [ ] Accessibility audit with real users (#629, #630)
