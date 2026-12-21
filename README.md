<p align="center"><img src="public/icons/icon.svg" alt="RagatLive icon" width="96" height="96" /></p>

<h1 align="center">🩸 RagatLive</h1>

<p align="center"><strong>Blood found in minutes, not hours of calls.</strong></p>

<p align="center">
  A free, open-source way to ask for blood and to find a donor in Nepal.
</p>

<p align="center">
  <a href="https://ragatlive.vercel.app"><strong>Open the website</strong></a> ·
  <a href="https://ragatlive.vercel.app/request">Post a blood request</a> ·
  <a href="https://ragatlive.vercel.app/donor">Become a donor</a> ·
  <a href="https://ragatlive.vercel.app/bots">Chat bots</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Open%20Source-MIT-green?style=for-the-badge" alt="MIT License" />
  <img src="https://img.shields.io/badge/Community-Maintained-blue?style=for-the-badge" alt="Community Maintained" />
  <img src="https://img.shields.io/badge/Region-Nepal-red?style=for-the-badge" alt="Nepal" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma" alt="Prisma" />
</p>

---

## What is RagatLive?

When someone needs blood, the family often spends hours calling friends and
posting in social media groups. RagatLive makes that search shorter.

A family can post a request in under a minute. The request gets a live link that
anyone can share. Compatible donors nearby can get an alert. When the blood is
arranged, the family closes the request and the contact number is hidden.

There is no account and no fee. You can use the website, or a chat app:
WhatsApp, Telegram or Discord.

> ⚠️ **In a medical emergency, call the hospital or a blood bank first.**
> RagatLive is a coordination tool. It is not a hospital, a blood bank or a
> medical service. Do not delay treatment while you wait for a reply here.

## How it works

```mermaid
flowchart LR
  A[Family posts a request] --> B[Live link is created]
  B --> C[Compatible donors nearby get an alert]
  C --> D[Donor opens the request]
  D --> E[Blood is arranged]
  E --> F[Request is closed and contact is hidden]
```

## Screenshots

![Request flow](docs/images/request-flow.svg)

![Donor page](docs/images/donor-page.svg)

## Project status

RagatLive is **in development**. You can use it today, but some parts are
limited:

- Phone verification needs an SMS provider. Until then, a code may not arrive.
- Email alerts are new and not yet tested with a real mail domain.
- The WhatsApp, Telegram and Discord bots are in beta. A channel may be
  offline on a given deployment.
- Some deployments may store data in a temporary store, so a record can be lost
  after a restart.

Read the [public limitations page](https://ragatlive.vercel.app/limitations)
for plain facts for families. Developers can read the
[technical readiness list](docs/limitations.md). We fix these in the open:
[open issues](https://github.com/ashokrimal/ragatlive/issues).

## How it helps

| Problem | What RagatLive does |
| --- | --- |
| Calling many people takes hours | One request, one shareable link |
| Donors do not know who needs blood nearby | District and blood group matching |
| Donors get too many messages | Alerts only for a compatible group and area |
| Old requests stay online | Requests expire after 24 hours |
| Fake or duplicate posts | Reports, duplicate check and contact hiding |
| Not everyone can install an app | Website plus WhatsApp, Telegram and Discord |

## Use RagatLive

### I need blood

1. Open [ragatlive.vercel.app/request](https://ragatlive.vercel.app/request).
   The page reminds you to call the hospital or a blood bank first, with a
   link to call 102 for an ambulance and to the blood bank directory.
2. Choose the blood group, blood component (whole blood, platelets or plasma), units and urgency.
3. Add the hospital, district and a contact number. Tap the district field to
   use a recent district, pick **Near me**, or search all districts. Tap the
   hospital field to pick a suggested hospital, or type any hospital name.
4. Post the request.
5. Share the live link with family and friends.

After posting, you can verify the family phone number with an SMS code.
This step is optional. A verified request shows a **Verified phone** badge.

The request appears on the live board. A compatible donor may get an alert.
When blood is arranged, open the private close link you got when you posted
and tap **Mark as fulfilled**. If you posted from a chat bot, reply **DONE** in
that chat. On Telegram or Discord, use `/done`. Keep the private close link to
yourself: the public link you share with groups cannot close the request.

### I want to donate

1. Open [ragatlive.vercel.app/donor](https://ragatlive.vercel.app/donor).
2. Add your name, blood group, district and phone number.
3. Choose if you want to be listed in the public donor directory.
4. Claim this device to see matching requests in the web alert inbox, or pause and resume alerts at any time.

Your phone number is not shown publicly. You get an alert only when a request
matches your blood group and area, subject to the 90-day donation gap.

### I want to find a request

The [live board](https://ragatlive.vercel.app) shows active requests. Filter by
district, blood group and urgency. Tap **Show map** to see request pins by
district; tap a pin to open the request. The map loads only when you ask for it,
so it does not slow down a slow connection. Each request has a live status page.
On each card, tap **Call family**, **I can donate**, or **Share**.

### I need a blood bank number

The [blood bank directory](https://ragatlive.vercel.app/blood-banks) lists Nepal
Red Cross centres and hospital blood banks with phone numbers. Search by name or
district, or share your location to see the nearest first. Call the bank to
check stock and opening hours. Anyone can add a missing number; a volunteer
calls it before it appears on the page.

### I use a chat app

The same bot answers on WhatsApp, Telegram and Discord, but the bots are in
beta. A channel may be offline on a given deployment and may answer late or
not at all. A request posted in one channel appears on the same board.

- [See the bot channels and open the bots](https://ragatlive.vercel.app/bots)
- [WhatsApp bot guide](https://ragatlive.vercel.app/whatsapp)
- [Telegram bot guide](https://ragatlive.vercel.app/telegram)
- [Discord bot guide](https://ragatlive.vercel.app/discord)

## Safety and privacy

- Contact numbers are hidden when a request is fulfilled, cancelled or expired.
- Donor numbers are never shown on the public board.
- Predictive-alert history keeps a donor number for 90 days, then deletes it.
- Three separate reports can close a suspicious request.
- You can report a request from its status page.
- Public endpoints are rate limited.

Never post a real patient's details in a public issue or a social post.

## For developers and contributors

The main README is for people who use the site. If you want to run, change or
document the project, start here:

- **[DEVELOPERS.md](DEVELOPERS.md)** — setup, environment variables,
  architecture, API reference and development rules.
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — the contribution workflow and coding
  conventions.
- **[docs/team.md](docs/team.md)** — every team role and how to join. You do not
  need to code.
- **[docs/](docs/README.md)** — language guide, feature guide and reference.
- **[ACCESSIBILITY.md](ACCESSIBILITY.md)** — the accessibility target and known
  gaps.
- **[Volunteer form](https://github.com/ashokrimal/ragatlive/issues/new?template=volunteer.yml)**
  — join as a bot maintainer, designer, writer, translator, social media helper,
  advisor or sponsor.
- **[Issues](https://github.com/ashokrimal/ragatlive/issues)** — bugs, ideas and
  every known limitation.
- **[Volunteer form](https://github.com/ashokrimal/ragatlive/issues/new?template=volunteer.yml)**
  or the [issue tracker](https://github.com/ashokrimal/ragatlive/issues) — ask a
  question before you start.

## Support the project

You do not need to write code to help.

- Donate blood and encourage others to donate.
- Share RagatLive with your family, friends and local groups.
- Report a bug or an unclear page.
- Help check district and hospital names.
- Sponsor hosting, printing or a blood donation camp. Read
  [docs/team.md](docs/team.md) first. Blood is never bought or sold.

## Creator and contributors

RagatLive was started by **Ashok Rimal** ([@ashokrimal](https://github.com/ashokrimal)).
It is maintained by its open-source community.

Every contribution shows on the
[contributors page](https://ragatlive.vercel.app/contributors), read from GitHub.

## License

[MIT License](LICENSE). The software is free to use, study, change and share.
