# The RagatLive team

RagatLive is run by a team, not by one person. Each person owns a field and
helps in the way they know best. You do not need to code to join.

This page says which roles exist, what each role does, and how to start.

## How work is done

One issue, one branch, one pull request.

1. **Find or open an issue.** Say what you want to change and why. Use the
   [volunteer form](https://github.com/ashokrimal/ragatlive/issues/new?template=volunteer.yml)
   for a role, or a bug or feature form for code work.
2. **Claim it.** Comment "I am working on this" on the issue. A maintainer
   assigns it to you. This tells other people that the work is taken.
3. **Work on a branch** named after the issue, for example
   `feat/telegram-alerts` or `docs/whatsapp-setup`.
4. **Open a pull request early** as a draft if the change is large. Other
   people can then see the direction before the work is finished.
5. **Ask for a review.** One other person reviews a normal change. Two people
   review a change to privacy, security, blood rules or donor alerts.
6. **Merge when the checks pass.** CI must be green. Do not merge your own
   change without a review, except for a one-line docs fix.

If two people want the same issue, the first comment wins. Pick another issue
or ask a maintainer to split the work.

## Roles

| Role | What the person does | Good for |
| --- | --- | --- |
| Bot maintainer — WhatsApp | Keep the Meta app, phone number, webhook, templates and secrets healthy. Test real messages. Watch delivery errors. | Someone who can follow the [WhatsApp setup guide](whatsapp-setup.md) and check logs |
| Bot maintainer — Telegram | Keep `@RagatLiveBot` and its webhook secret working. Test commands and free-text requests. | Someone who knows BotFather or can learn it in an hour |
| Bot maintainer — Discord | Keep the Discord app, slash commands and webhook working. | Someone who runs a Discord server |
| Frontend developer | Pages, forms, layout and the live board in `src/app/` and `src/components/`. | React and Tailwind |
| Backend developer | Request, donor, alert and webhook logic in `src/server/` and `src/features/`. | TypeScript, APIs, PostgreSQL |
| Database maintainer | Schema, migrations, backups and data retention. | PostgreSQL |
| Security reviewer | Review webhooks, rate limits, private data and secrets. | Security or backend experience |
| Accessibility reviewer | Keep the 44 px targets, contrast, keyboard use and reflow rules. See [ACCESSIBILITY.md](../ACCESSIBILITY.md). | Testing with a screen reader or keyboard |
| Designer | Screens, flow, icons and the certificate design. | Figma or similar |
| Technical writer | Keep `README.md`, `docs/` and the setup guides correct. | Clear writing |
| Translator | Nepali, Roman Nepali and new languages. See [adding-a-language.md](adding-a-language.md). | Fluent Nepali or another language |
| Social media manager | Post updates, answer messages, keep the community active. | Facebook, Instagram, X, TikTok, LinkedIn |
| Content creator | Short videos, posts, posters and stories about blood donation. | Video or design |
| Community moderator | Welcome new people, answer questions, keep the Slack calm. | Patient, friendly people |
| Partnership lead | Talk to hospitals, blood banks, Red Cross, colleges and clubs. | Local contacts in Nepal |
| Nonprofit advisor | Help with the legal form, a constitution, a bank account and how a community group runs. | Experience with a nonprofit or NGO |
| Fundraising and sponsorship lead | Find sponsors for campaigns, donor gifts, hosting and printing. | Sales, grants or CSR contacts |
| Reviewer | Review pull requests in your field and keep the queue short. | Anyone with some experience |

Roles are not exclusive. You can hold one role and help in another field later.

## Bot maintainers

The bots are the main access path for people who do not use the website. A bot
maintainer owns three things:

1. **The account.** The Meta app, the Telegram bot or the Discord app, and the
   phone number.
2. **The secrets.** `WHATSAPP_*`, `TELEGRAM_*` and `DISCORD_*` in the
   deployment settings. Never in a file and never in an issue.
3. **The health.** Read `/api/health`, read the server logs, and test a real
   request and a real donor alert after a change.

Do this check once a week:

- [ ] `/api/health` shows the channel as configured.
- [ ] A test message creates a request.
- [ ] A compatible donor gets an alert.
- [ ] A request can be marked fulfilled.
- [ ] No secret appears in the repository, an issue or a screenshot.

## Sponsorship

The project has no sponsor today. Sponsorship can cover:

- hosting and database costs,
- printing and campaign materials,
- donor thank-you items (for example a certificate, a badge or a T-shirt),
- travel for a blood donation camp.

RagatLive never sells blood and never pays a person for blood. Sponsorship pays
for costs, not for blood.

The [/support](/support) page names the three running costs and their billing
period: hosting every month, messages every month, and the domain once a year. It
says how support is spent. It lists no rupee cost figures yet. It does show
suggested gift amounts (Rs 100, Rs 500 and Rs 1,000) as examples only, plus an
Other chip to type another amount. A tap copies the plain number to paste in a
wallet app. An empty or non-numeric entry shows a message and copies nothing.

### Business sponsorship

A shop, college or bank can sponsor RagatLive costs. The contact route is one
GitHub issue titled "Sponsorship offer". Do not post bank details, card numbers
or private company papers in an issue.

What a business gets:

- a logo and a short line on the supporters wall on `/support`,
- a mention in the README.

What the project will not do:

- no business logo on a blood request or an alert,
- no change to who gets alerted,
- no effect on blood matching or request handling,
- no patient or donor data shared with the sponsor.

Short agreement:

- Sponsorship pays for costs such as hosting, messages, printing and camp travel.
  It never pays for blood and never pays a person for blood.
- RagatLive is not a registered charity, so there is no tax receipt.
- The sponsor's logo and short line appear only on the supporters wall and in the
  README, and can be removed on request.
- The sponsor has no access to private request, donor or patient data.
- Either side can end the sponsorship at any time.

### Ways to give

Direct payment inside Nepal is the recommended way to support the project.
RagatLive is run by one person and is not a registered charity, so a donation
brings no tax receipt. Card
payments and small tips also work: GitHub Sponsors and Ko-fi. The links are on
the [/support](/support) page.

Inside Nepal, the [/support](/support) page takes payment directly from a bank
or a wallet:

| Service | Pay to |
| --- | --- |
| eSewa (wallet) | `9867597146` |
| Khalti (wallet) | `9867597146` |
| connectIPS (bank transfer) | `9867597146` |
| Global IME Bank (account) | `24507010099907` |

connectIPS sends money from a bank account to a mobile number, so its card says
"Mobile number" and not "Wallet number". The code is a P2P transfer code, and the
account name on it is Ashok Rimal.

Each service is a card that opens and closes. The card has a "Paying on this phone?" box with a visible Copy number button and a Save QR image link. The QR scan steps are for a second phone or a printout. Tap the code, or press and hold it, to copy the number too. The QR images live in `public/sponsors/` and the brand marks
in `public/sponsors/icons/`, each 96 px and under 6 KB. A phone gets a 480 px copy
of the eSewa, connectIPS and Global IME codes, about half the bytes of the full
image. The cards are built in `src/components/SupportPageClient.tsx`.

A monthly gift works through GitHub Sponsors only. A personal wallet cannot take
a repeat payment, so the page tells a wallet donor to set a phone reminder.

A print-ready poster lives at `/sponsor-poster`. It carries the same codes and
numbers, from `DIRECT_SPONSORS`, for a camp, a shop or a college notice board.
Choose A4 or A5 paper, and choose both languages, English only or Nepali only.
The print style sets the matching `@page` size. The A5 sheet and the Nepali-only
sheet use print sizes made for that paper, so no text is cut and the Nepali-only
sheet has one language with larger text. The same safety line prints on every
sheet. A new card added to `DIRECT_SPONSORS` appears on every sheet.

A shared link to the home page, [/request](/request), [/support](/support) or a
request status page shows a preview card in WhatsApp, Telegram and X: the
RagatLive drop mark, a short label and the page title. Each card is a 1200 × 630
PNG made with `next/og` by a colocated `opengraph-image.tsx` file, with flat
colours and no photos so it stays small on a slow phone. The share buttons and
the copy button on the support page share the site's `/support` URL from
`absoluteUrl`, not the GitHub repo. Links to issues and docs still go to GitHub.

A shared link to [/support](/support) shows a preview card in WhatsApp, Telegram
and X: the RagatLive drop mark, the word Support and the page title. The card
is a 1200 × 630 PNG made by `src/app/support/opengraph-image.tsx` with
`next/og`, with flat colours and no photos so it stays small on a slow phone.

A test opens every shown QR image and checks that it pays the number on its card,
so a wrong image fails before a donor sees it.

Each card also prints the account name that the code carries, so the name in the
donor's app matches the name on the page. Next to every number a short check
says "Your app must show Ashok Rimal before you confirm." and links to the
safety line below the cards. The name comes from `holder` in
`src/shared/direct-sponsors.ts`. The `/sponsor-poster` page prints the same
check on each code.

A wallet payment carries no name, so the project cannot see who sent it. The
"Sent the money? Tell us" box on the [/support](/support) page has a short form
for a donor to report a payment with no GitHub account. The form asks for the
method, the date, an optional amount, an optional public name and an optional
short message. It never asks for a phone number, an email, a card number or a
payment screenshot. The "Sponsorship sent" form
(`.github/ISSUE_TEMPLATE/sponsorship.yml`) still works for donors who prefer
GitHub.

Each report is saved as `PENDING` in the `sponsor_reports` table and stays off
the page until the owner confirms the money arrived. The owner reviews the queue
with `GET /api/admin/sponsors` and approves or hides a report with
`PATCH /api/admin/sponsors` (`{"id": "…", "action": "approve" | "hide"}`), using
`REPORTS_SECRET` or `CRON_SECRET` as a Bearer token. Nothing is public until
approved.

The supporter wall on [/support](/support) is built from approved reports that
carry a public name, not from a hand-edited file. A report with no public name is
never listed. The badge comes from the reported amount: under Rs 500 or no
amount is Seed, Rs 500 to Rs 1,999 is Friend, Rs 2,000 to Rs 4,999 is Patron and
Rs 5,000 or more is Champion. The code lives in
`src/server/db/repositories/sponsors.ts` and `src/data/supporters.ts`.

The `/support` page explains each badge in a short list under the supporter
heading, with the amount band for Seed, Friend, Patron and Champion. The bands
come from `TIER_MINIMUMS` through `TIER_BANDS`, so the text and the badge rule
cannot drift apart. The list also says that every amount helps and that a tier
shows the size of the gift, not a rank.

A donor who wants their public name changed or removed uses the "Remove or
change my name" form on [/support](/support#name-request). It asks for the name
shown on the wall, an optional new name and an optional short reason; no account
or contact detail is needed. Each request is saved as `PENDING` in
`supporter_name_requests`. Read the queue with
`GET /api/admin/supporter-name-requests` and mark a request done with
`PATCH /api/admin/supporter-name-requests` (`{"id":"…","action":"done"}`),
using the same auth as `/api/admin/sponsors`. Hide or edit the approved report so
the old name comes off the wall (or the new name replaces it), then mark the
request done. Aim to act within 3 working days.

### Money ledger

The [/support](/support) page shows a short money ledger under the three cost
cards: money in, money out, the totals for the current year and the balance (all
money in minus all money out).

- **Money in** comes from approved payment reports that carry an amount. A
  report with no amount is not counted. A payment that never went through the
  report form, for example a GitHub Sponsors payout, goes in `LEDGER_INCOME` in
  `src/data/ledger.ts`.
- **Money out** is `LEDGER_EXPENSES` in `src/data/ledger.ts`. Add one line for
  each paid bill: `id`, the date the money left the account (`YYYY-MM-DD`),
  `kind` (`hosting`, `messaging`, `domain` or `other`), the `amount` in rupees
  and, for `other`, a short `note` that says what it paid for. Add the line only
  after the bill is paid, with the amount on the receipt. Send it as a pull
  request so someone else can check it.
- Each cost card shows the total paid from recorded bills and links to the ledger
  lines that paid it.
- A donor name shows only when the donor chose to be listed in the report. A
  line with no name shows "Anonymous" and has no link.
- An empty ledger still shows the totals as Rs 0 and a short note.

The code lives in `src/data/ledger.ts` and the ledger section of
`src/components/SupportPageClient.tsx`. Never add an example amount or a plan as
a ledger line.

Always check the account name in the app before you confirm a payment. RagatLive
never asks for money to post or close a blood request.

A donor who cannot give money can still share the page, translate the text or
report a wrong hospital or number. The support page lists these three routes.

To discuss sponsorship, open an issue with the title "Sponsorship offer" or
write to the project creator. Do not post bank details, card numbers or private
company papers in an issue. The three numbers above are already public on the
support page; keep any other bank detail private.

## How contributions are recognised

- Every commit appears on the `/contributors` page automatically, read from
  GitHub. You do not need to add your name anywhere.
- A role holder is listed in this file when the team agrees.
- A significant contribution is named in the release notes or a social post.

## Join

Open the [volunteer form](https://github.com/ashokrimal/ragatlive/issues/new?template=volunteer.yml)
and choose a role. Say how much time you have and what you already know. A
maintainer will answer and help you start.

To ask a question before you start, open an issue or send the volunteer form.

All team members follow the [Code of Conduct](../CODE_OF_CONDUCT.md).

---

Last reviewed: 2026-12-19
