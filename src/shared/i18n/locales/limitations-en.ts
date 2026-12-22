import type { LimitationsDict } from "./limitations";

export const limitationsEn: LimitationsDict = {
  eyebrow: "Transparency",
  title: "What works today, and what does not",
  updated: "Last updated: 22 December 2026",
  intro:
    "RagatLive is a small, open-source project. This page shows what you can trust today, what is still limited, and what is not ready for real use.",
  summary:
    "If you need blood now, read What you should know first. It has plain facts for families.",
  jumpLabel: "Jump to a section",
  jumpKnow: "What you should know",
  jumpDeveloper: "Developer readiness",
  emergencyTitle: "In an emergency, do not wait for this site",
  emergencyBody:
    "RagatLive is a coordination tool. It is not a hospital, a blood bank or an ambulance service. Call the hospital or the nearest blood bank first. Ask the hospital staff to arrange blood while you use this site.",
  emergencyBloodBanks: "Find a blood bank",
  emergencyPost: "Post a request",
  knowTitle: "What you should know",
  knowIntro:
    "Plain facts for families who need blood now. Nothing here is a technical list.",
  knowListTitle: "Things to remember",
  know: [
    {
      title: "Blood stock is not live",
      body: "RagatLive does not show how many units a blood bank has. Call the blood bank to check before you go.",
    },
    {
      title: "A phone code may not arrive",
      body: "Some actions ask for a phone code. If no code arrives, try again. You can still call the hospital or a blood bank.",
    },
    {
      title: "Live updates need internet",
      body: "You need mobile data or Wi-Fi to see live requests and alerts. You can still fill the request form offline, and it sends when you reconnect.",
    },
    {
      title: "Chat bots can be slow",
      body: "WhatsApp, Telegram and Discord are in beta. A bot may reply late or not at all. Use the website or call the family if you need help now.",
    },
    {
      title: "Your phone number is shown only while the request is active",
      body: "When the request is fulfilled, cancelled or 24 hours pass, the phone number is hidden from the public page and the board.",
    },
  ],
  worksTitle: "What works today",
  works: [
    "Post a request on the web, or in a chat bot when it is open, and get a live link.",
    "Find active requests by blood group, district and urgency on the live board.",
    "Matching requests can send an alert if a channel is set up. Alerts can be late or fail.",
    "Join the donor directory and get alerts for requests near you.",
    "Close a request when blood is arranged. The phone number is then hidden from the public page.",
    "Report a fake or wrong request from its status page. The 90-day donation gap and the 24-hour expiry rule apply.",
    "Save a request while offline and send it after the connection returns.",
  ],
  devTitle: "Developer readiness",
  devIntro:
    "Technical limits, readiness checks and issue links for contributors and operators.",
  limitedTitle: "What is limited",
  limitedIntro:
    "These parts work, but they are not complete or not proven at scale.",
  limited: [
    {
      title: "Phone verification needs a provider",
      body: "If no SMS, Telegram or WhatsApp provider is configured, a code may not arrive. The request form and donor claim then cannot be completed.",
      issue: null,
    },
    {
      title: "Email alerts need a real sending domain",
      body: "Email delivery works in tests, but it has not run on a real mail domain at scale.",
      issue: null,
    },
    {
      title: "Bots are in beta",
      body: "WhatsApp, Telegram and Discord work in beta. A channel can be offline on a given deployment and may answer late or not at all.",
      issue: null,
    },
    {
      title: "Accessibility is not fully audited",
      body: "Keyboard and screen-reader support is built in. A manual check on real devices with screen readers and 200% zoom is still open.",
      issue: 629,
    },
    {
      title: "Live updates need a network connection",
      body: "The site does not work fully offline. Typed request and donor drafts are kept for 24 hours, and an offline request is queued and sent after reconnect.",
      issue: null,
    },
    {
      title: "No live hospital inventory link",
      body: "RagatLive does not show live blood-bank stock. Call the blood bank to confirm units.",
      issue: null,
    },
  ],
  notReadyTitle: "What is not ready",
  notReadyIntro:
    "Do not depend on these for a real emergency until the linked issue is closed.",
  notReady: [
    {
      title: "Backup restore drill has not run yet",
      body: "Backup and restore scripts and a runbook exist, but the recorded restore drill is still pending.",
      issue: null,
    },
    {
      title: "External uptime check is recommended",
      body: "Health, failed-alert and daily monitoring exist. Connect an external uptime monitor to alert the team when the whole site is down.",
      issue: null,
    },
    {
      title: "Manual accessibility check is pending",
      body: "Automated checks pass. A real-device check with screen readers and 200% zoom is still open.",
      issue: 630,
    },
    {
      title: "WhatsApp end-to-end testing is blocked on Meta credentials",
      body: "The WhatsApp bot needs Meta API credentials and an approved template before its full flow can be tested.",
      issue: 21,
    },
    {
      title: "Legal and financial form is undefined",
      body: "The project has no registered legal entity, privacy officer or funding structure yet.",
      issue: 135,
    },
  ],
  checklistTitle: "Production-readiness checklist",
  checklistIntro:
    "A deployment should meet every item before it is presented as a production service.",
  checklist: [
    { label: "PostgreSQL database", status: "done", issue: null },
    {
      label: "SMS provider for phone codes",
      status: "partial",
      issue: null,
    },
    {
      label: "Email sender on a real domain",
      status: "partial",
      issue: null,
    },
    { label: "Approved WhatsApp template", status: "partial", issue: null },
    {
      label: "Uptime, error and failed-message monitoring",
      status: "partial",
      issue: null,
    },
    {
      label: "Scheduled backups and a restore test",
      status: "partial",
      issue: null,
    },
    {
      label: "Legal entity and privacy contact",
      status: "missing",
      issue: 135,
    },
    {
      label: "Individual admin sign-in and audit log",
      status: "done",
      issue: null,
    },
    { label: "End-to-end browser tests", status: "done", issue: null },
    {
      label: "Accessibility audit with real users",
      status: "partial",
      issue: 630,
    },
  ],
  statusDone: "Ready",
  statusPartial: "Partial",
  statusMissing: "Not ready",
  issueLink: "Issue #{n}",
  note: "We update this page when a limitation is fixed. If you find a missing limitation, open an issue.",
  openIssues: "Open the issue tracker",
};
