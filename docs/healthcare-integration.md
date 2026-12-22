# Healthcare integration: design note

> Status: discussion note for [#27](https://github.com/ashokrimal/ragatlive/issues/27).
> This page records options and risks. It does not promise a code change and the
> issue stays open until a partner agrees to a pilot.

## Goal

Reduce fake or misleading requests and add a trusted blood-supply fallback. Do
this without exposing donor contact details or patient information.

## What already exists

- The admin keeps a verified hospital list at `/admin/hospitals`.
- A new request is stamped `hospitalVerified` when its hospital name and district
  match that list. See `isVerifiedHospital` in
  `src/server/db/repositories/verified-hospitals.ts` and the stamp in
  `src/features/requests/service.ts`.
- `RequestCard` and `RequestStatusView` show a "Listed hospital" badge when
  the hospital check passes. The hint says that hospital staff have not confirmed
  the request. A request that passes neither the phone nor the hospital check
  also shows a clear "Unverified request" badge.
- The trust rules live in `src/shared/trust.ts` (`requestTrust`) and are covered
  by `tests/request-verification.test.ts`.
- Donor records hold a self-reported donation count and last donation date.
- Abuse reports and the moderation queue already exist.

The current badge means "this hospital is on the admin list". It does **not**
mean hospital staff confirmed the request. Any pilot must make that difference
clear in the label.

- The public `/blood-bank-stock` page lists nearby blood banks and links to the
  Ministry portal for live stock and to Hamro LifeBank's request form and
  hotline. It does not copy or cache partner stock data.

## Partner landscape

- The Ministry of Health runs a public [Blood Information Portal](https://freehealth.mohp.gov.np/blood-bank).
  It shows stock by blood group, component and district, with a last-sync time.
  No public API or data licence was found. Ask the ministry before using it.
- [Hamro LifeBank](https://hamrolifebank.com/) digitises blood-bank inventory and
  donor records. It reports a consent protocol for donor search. No public API
  was found. A partnership and a written data-sharing agreement are needed.
- Many Nepal Red Cross Society blood banks still use registers or spreadsheets.
  Assume manual stock updates, not a real-time API.

Sources are linked in the last section. Treat vendor pages as claims, not as
technical documentation.

## Options

| Option | What it does | Donor data | Effort | Risk |
| --- | --- | --- | --- | --- |
| A. Hospital-confirmed request | Hospital staff open a one-time link and confirm that the request is real. | None | Medium | Low, if the link is bound and short-lived |
| B. Blood-bank stock feed | Show nearby stock counts from an API or a signed CSV import. | None | Medium to high | Medium; stale stock can send families to an empty bank |
| C. Verified donor pool lookup | Ask a partner to search its donor database when local donors do not respond. | High | High | High; consent, legal basis and audit are unresolved |

### A. Hospital-confirmed request (recommended first)

Flow:

1. An admin creates a confirmation link for one active request and one hospital.
2. Hospital staff open the link, enter their name and role, and confirm the
   request. No account is needed.
3. The request shows "Confirmed by hospital" with the time. The mark expires
   after 24 hours or when the request closes.
4. The link is single use, rate limited and stored only as a hash. An admin can
   revoke it.

This gives the trust benefit with no donor or patient data. It needs a human
contact at each hospital, so start with one or two hospitals.

### B. Blood-bank stock feed (recommended second)

Use stock counts only, never donor records. Support two inputs:

- a pull API, if a partner provides one;
- a signed CSV upload for banks without an API.

Store one row per bank, blood group, component and observation time. Show the
"last updated" time next to every count. Hide or mark stale data after a short
window. Do not turn stock counts into a request status automatically.

### C. Verified donor pool lookup (do not start now)

This option shares the most sensitive data. It needs a written agreement, an
explicit donor opt-in, a lawful basis, a retention limit, an audit trail and a
clear rule for who may search. Registration or phone verification is not consent
to share a donor record with a hospital. Defer this option until A and B work.

## Privacy and safety guardrails

- Collect the least data needed. Do not add patient name, diagnosis, blood bag
  identifiers or donor phone numbers to an integration payload.
- Use purpose limitation. A hospital confirmation must not become a marketing or
  donor-recruitment channel.
- Keep donor sharing opt-in and separate from normal registration.
- Store tokens as hashes. Use short expiry, single use, revocation and rate
  limits.
- Log who confirmed or imported what, and when. Keep an audit count for admins.
- Set a retention period for confirmation records and stock snapshots.
- Encrypt data in transit. Keep partner credentials in deployment secrets, never
  in a file or the repository.
- Review Nepal's Privacy Act, 2075 (2018) and any health-sector rules with a
  lawyer before a donor-data pilot. This note is not legal advice.
- Agree on a breach notification path before the first pilot.

## Possible data model

No migration is included in this note.

```text
hospital_confirmations
  id, request_id, hospital_id, confirmed_by_name, confirmed_role,
  token_hash, expires_at, confirmed_at, revoked_at, created_at

blood_bank_stock_snapshots
  id, bank_id, blood_group, component, units, observed_at,
  source, imported_by, created_at
```

Both tables avoid patient and donor identifiers. Reuse the existing
`verified_hospitals` table for the hospital name and district.

## First code slice

Ship this only after one hospital agrees to a pilot:

- Issue a one-time confirmation link from an admin page.
- Bind the link to one request and one hospital. Expire it after 24 hours.
- Confirm without an account. Record the person's name and role.
- Show "Confirmed by hospital" only while the confirmation is valid.
- Revoke the mark when the request is fulfilled, cancelled or expired.
- Add tests for expiry, reuse, wrong request, revoked link and closed request.
- Keep all donor fields out of the response.

## Open questions

1. Which hospital or blood bank will join a small pilot?
2. Who at the hospital is allowed to confirm a request?
3. Does any partner publish API documentation and a data licence?
4. What is the lawful basis and consent wording for a donor pool?
5. Where must partner data be stored, and for how long?
6. Does "confirmed" mean the request is real, or that blood is available?

## References

- Ministry of Health, [Blood Information Portal](https://freehealth.mohp.gov.np/blood-bank).
- Hamro LifeBank, [digital blood system](https://hamrolifebank.com/) and
  [blood-bank digitisation guidelines](https://hamrolifebank.com/digitization-guidelines-for-a-blood-bank).
- Hamro LifeBank, [2024 hotline report](https://assets.rumsan.net/hamro-lifebank/website/images/annual-hotline-report-2024-end.pdf).
- Nepal Privacy Act, 2075 (2018). Get the official text and legal review before
  a donor-data pilot.

Last reviewed: 2026-12-22
