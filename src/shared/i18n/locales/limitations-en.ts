import type { LimitationsDict } from "./limitations";

export const limitationsEn: LimitationsDict = {
  eyebrow: "Transparency",
  title: "What works today, and what does not",
  updated: "Last updated: 19 December 2026",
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
      title: "The site needs internet",
      body: "You need mobile data or Wi-Fi to use RagatLive. The request form does not work offline.",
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
  ],
  devTitle: "Developer readiness",
  devIntro:
    "Technical limits, readiness checks and issue links for contributors and operators.",
  limitedTitle: "What is limited",
  limitedIntro:
    "These parts work, but they are not complete or not proven at scale.",
  limited: [
    {
      title: "Phone verification needs an SMS provider",
      body: "If the deployment has no SMS provider, a code may not arrive. The request form and donor claim then cannot be completed.",
      issue: 125,
    },
    {
      title: "Email alerts are new",
      body: "Email delivery works in tests but has not run on a real mail domain at scale.",
      issue: 126,
    },
    {
      title: "Bots are in beta",
      body: "WhatsApp, Telegram and Discord work in beta. A channel can be offline on a given deployment and may answer late or not at all.",
      issue: 133,
    },
    {
      title: "Accessibility is not fully audited",
      body: "Keyboard and screen-reader support is built in, but a full audit with assistive-technology users is still open.",
      issue: 122,
    },
    {
      title: "Data export and deletion are self-service",
      body: "Requesters verify their phone with a short code, then export or delete their request data. Donors can do the same from the privacy center. Deletion removes or anonymises records, and contact details are hidden once a request is closed. An SMS provider is still needed for the code.",
      issue: 771,
    },
    {
      title: "Some deployments use a temporary store",
      body: "Without PostgreSQL, data is kept in memory and disappears when the process restarts.",
      issue: 127,
    },
    {
      title: "No offline mode",
      body: "The site needs a network connection. A weak 3G signal can make a page slow, so there is no offline request form. Typed request and donor details are saved as a draft on your device for 24 hours and restored after a reload.",
      issue: 78,
    },
    {
      title: "No hospital inventory link",
      body: "RagatLive does not show real blood-bank stock. Call the blood bank to confirm units.",
      issue: 53,
    },
  ],
  notReadyTitle: "What is not ready",
  notReadyIntro:
    "Do not depend on these for a real emergency until the linked issue is closed.",
  notReady: [
    {
      title: "Production database is required",
      body: "A real deployment must set PostgreSQL. The in-memory fallback is for a demo only.",
      issue: 127,
    },
    {
      title: "No backup or restore drill",
      body: "There is no scheduled backup and no tested restore process for production data.",
      issue: 128,
    },
    {
      title: "No monitoring or alerting",
      body: "The team has no uptime page, error tracker or alert for failed messages.",
      issue: 130,
    },
    {
      title: "Admin access is a shared URL token",
      body: "Moderation uses a secret link, not individual accounts. There is no audit log per person.",
      issue: 129,
    },
    {
      title: "No end-to-end browser tests",
      body: "Unit and accessibility tests exist. A full browser test of the request and donor flows is still missing.",
      issue: 131,
    },
    {
      title: "Legal and financial form is undefined",
      body: "The project has no registered legal entity, privacy officer or funding structure yet.",
      issue: 135,
    },
    {
      title: "No coordinator escalation",
      body: "There is no staffed desk to call when a request gets no donor response.",
      issue: 115,
    },
    {
      title: "No voice notes",
      body: "A requester must type. Voice messages are not accepted on any channel yet.",
      issue: 120,
    },
  ],
  checklistTitle: "Production-readiness checklist",
  checklistIntro:
    "A deployment should meet every item before it is presented as a production service.",
  checklist: [
    { label: "PostgreSQL database", status: "missing", issue: 127 },
    { label: "SMS provider for phone codes", status: "missing", issue: 125 },
    { label: "Email sender on a real domain", status: "partial", issue: 126 },
    { label: "Approved WhatsApp template", status: "partial", issue: null },
    {
      label: "Uptime, error and failed-message monitoring",
      status: "missing",
      issue: 130,
    },
    {
      label: "Scheduled backups and a restore test",
      status: "missing",
      issue: 128,
    },
    {
      label: "Legal entity and privacy contact",
      status: "missing",
      issue: 135,
    },
    {
      label: "Individual admin sign-in and audit log",
      status: "missing",
      issue: 129,
    },
    { label: "End-to-end browser tests", status: "missing", issue: 131 },
    {
      label: "Accessibility audit with real users",
      status: "partial",
      issue: 122,
    },
  ],
  statusDone: "Ready",
  statusPartial: "Partial",
  statusMissing: "Not ready",
  issueLink: "Issue #{n}",
  note: "We update this page when a limitation is fixed. If you find a missing limitation, open an issue.",
  openIssues: "Open the issue tracker",
};
