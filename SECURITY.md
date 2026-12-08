# Security policy

RagatLive coordinates emergency blood requests and stores contact details for
patients, families and donors. A security bug here can expose a person at a
hospital gate, so please report problems privately instead of in a public
issue.

## Supported versions

The project is deployed continuously from `main`. Only the latest commit on
`main` is supported; there are no maintained release branches.

## Reporting a vulnerability

Use GitHub's private vulnerability reporting on this repository:

<https://github.com/ashokrimal/ragatlive/security/advisories/new>

Please include:

- the affected page, API route or module (for example `src/app/api/requests/route.ts`);
- what an attacker can do, and what they need to start (no account? any phone number?);
- steps to reproduce, or a proof of concept;
- whether personal data (a contact number, a request, a donor record) could be exposed;
- any log lines, screenshots or request/response pairs, with real phone numbers redacted.

If you cannot use GitHub advisories, contact the maintainer privately through
<https://github.com/ashokrimal> rather than opening a public issue.

### What to expect

- We aim to acknowledge a report within 72 hours.
- We will confirm the impact, prepare a fix on a private branch, and publish a
  GitHub security advisory when a fix ships.
- We are happy to credit you in the advisory unless you prefer otherwise.
- Please give us a reasonable window to fix the issue before disclosing it.

## Please do not

- Test against the live deployment in a way that creates fake requests, alerts
  real donors, or degrades service for people who need it.
- Access, change or keep data that is not yours, including other people's
  requests, donor records or phone numbers.
- Use social engineering, spam, or automated scanning that generates load.
- Open a public issue, pull request or Slack message that describes an
  unpatched vulnerability.

## Scope

Especially relevant to this project:

- disclosure of contact information after a request is fulfilled, cancelled or
  expired (`src/shared/serialize.ts`, `src/server/reports.ts`);
- WhatsApp webhook authentication: signature verification and replay handling
  (`src/app/api/webhooks/whatsapp/route.ts`, `WHATSAPP_APP_SECRET`);
- authorization on moderator, cron and admin endpoints (`REPORTS_SECRET`,
  `CRON_SECRET`, `src/app/api/admin/`);
- SQL injection, unsafe query construction and mass-assignment in
  `src/server/db/`;
- cross-site scripting in user-supplied request text, and unsafe rendering of
  URLs;
- rate-limit bypass in `src/server/rate-limit.ts`;
- leaked secrets, tokens or personal data in the repository, build output or
  logs.

## Out of scope

- Reports from automated scanners without a working proof of concept, or
  missing hardening headers with no demonstrated impact.
- Clinical correctness of ABO/Rh matching or donation cooldowns. Those are
  important, but they are product issues: open a normal issue (see
  [CONTRIBUTING.md](CONTRIBUTING.md)).
- Vulnerabilities in third-party providers (Vercel, Prisma Postgres, Upstash,
  Meta WhatsApp Cloud API, Resend). Report them to the provider.
- Denial of service through raw traffic volume.

## Handling of data you find

If you encounter real personal data while testing, stop, do not copy or store
it, and mention it in the report so we can remove it. Never include real
patient information, donor phone numbers or access tokens in a report.
