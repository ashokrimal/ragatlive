# Technical readiness and limits

Last reviewed: 2026-12-20

This is the developer-facing list that used to sit on the public
`/limitations` page. The public page keeps only plain facts for families.

## What is limited

- **Phone verification needs a provider.** SMS codes need an SMS provider.
  Telegram and WhatsApp verification can check a number when those bots are
  configured. If no provider is configured, a code may not arrive.
- **Email alerts are new.** Email delivery is tested, but it has not run at
  scale on a real mail domain.
- **Bots are in beta.** WhatsApp, Telegram and Discord work in beta. A channel
  can be offline on a given deployment and may answer late or not at all.
- **Accessibility is not fully audited.** Automated checks cover fixed colour
  tokens and public page structure. A manual device pass with screen readers
  and 200% zoom is tracked in issues #629, #630 and #631.
- **Self-service data export and deletion.** Requesters verify their phone with a
  short code and can then export or delete their request data. Donors can do the
  same from the privacy center. Deletion removes or anonymises records, and
  contact details are hidden once a request is closed. An SMS provider is still
  needed for the code.
- **Some deployments use a temporary store.** Without PostgreSQL, data is kept
  in memory and disappears when the process restarts.
- **No full offline mode.** The site needs a network connection. Typed request
  and donor form values are saved as a draft on the device for 24 hours. A
  request saved offline is queued on the device, sent again after reconnect,
  and expires after 24 hours.
- **No hospital inventory link.** RagatLive does not show real blood-bank
  stock. Call the bank to confirm units.

## What is not ready

- **Backup and restore drill.** There is no scheduled backup and no tested
  restore process for production data.
- **Monitoring and alerting.** `/api/health` reports app and database status,
  configuration and failed-alert counts. Failed outbound alerts are visible on
  `/admin/alerts` and `/admin/ops`, and the monitoring cron sends a failed-alert
  notification and a daily summary when a webhook URL is configured. An
  external uptime check on `/api/health` is still recommended.
- **End-to-end browser tests.** Unit and accessibility checks exist. A full
  browser test of the request and donor flows is still missing.
- **Legal and financial form.** The project has no registered legal entity,
  privacy officer or funding structure yet.
- **Admin sign-in.** Admin access uses approved email accounts with signed
  session cookies. Admin actions are written to PostgreSQL and read from there
  on the audit page.

## Checklist before presenting a deployment as production

- [ ] PostgreSQL database
- [ ] SMS or bot provider for phone checks
- [ ] Email sender on a real domain
- [ ] Approved WhatsApp template
- [ ] Uptime, error and failed-message monitoring
- [ ] Scheduled backups and a restore test
- [ ] Legal entity and privacy contact
- [x] Durable admin audit log
- [ ] End-to-end browser tests
- [ ] Accessibility audit with real users
