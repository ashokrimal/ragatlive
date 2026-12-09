import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Droplet,
  MessageCircle,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { alertConfig } from "@/server/alerts";
import { getAlertDeliverySummary } from "@/server/db";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

/**
 * WhatsApp entry point.
 *
 * Only a configured number is ever shown. There is no simulated chat here and
 * no stand-in number: either the real bot is connected and we show its number,
 * or the page says so plainly and points at the web flow that works today.
 */

const digits = (process.env.WHATSAPP_BOT_NUMBER ?? "").replace(/\D/g, "");
const BOT_NUMBER = digits.length >= 10 ? digits : null;
const BOT_LINK = BOT_NUMBER ? `https://wa.me/${BOT_NUMBER}` : null;
const BOT_DISPLAY = BOT_NUMBER
  ? BOT_NUMBER.length === 13
    ? `+${BOT_NUMBER.slice(0, 3)} ${BOT_NUMBER.slice(3, 5)}-${BOT_NUMBER.slice(5, 9)}-${BOT_NUMBER.slice(9)}`
    : `+${BOT_NUMBER}`
  : null;

// Public invite, built from the application id the server already holds. The
// client id is public, not a secret. Permissions are the minimum the bot needs:
// View Channels, Send Messages, Embed Links, Read Message History and Use
// Application Commands.
const DISCORD_PERMISSIONS = "2147568640";
const DISCORD_APP_ID = (process.env.DISCORD_APPLICATION_ID ?? "").trim();
const DISCORD_INVITE = /^\d{15,25}$/.test(DISCORD_APP_ID)
  ? `https://discord.com/oauth2/authorize?client_id=${DISCORD_APP_ID}&scope=bot%20applications.commands&permissions=${DISCORD_PERMISSIONS}`
  : null;

// Configuration status, surfaced as booleans only — never the secret values.
const ALERTS = alertConfig();
const CONFIG_ROWS = [
  { label: "Webhook secret (WHATSAPP_APP_SECRET)", ok: Boolean(process.env.WHATSAPP_APP_SECRET?.trim()) },
  { label: "Verify token (WHATSAPP_VERIFY_TOKEN)", ok: Boolean(process.env.WHATSAPP_VERIFY_TOKEN?.trim()) },
  { label: "Access token (WHATSAPP_ACCESS_TOKEN)", ok: Boolean(process.env.WHATSAPP_ACCESS_TOKEN?.trim()) },
  { label: "Phone number ID (WHATSAPP_PHONE_NUMBER_ID)", ok: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()) },
  { label: "Bot number (WHATSAPP_BOT_NUMBER)", ok: BOT_NUMBER !== null },
  { label: "Donor alerts (template + credentials)", ok: ALERTS.configured },
];

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "WhatsApp bot",
  description:
    "Post a blood request, register as a donor, or close a request with DONE from WhatsApp. This page shows the live bot number and the messages it understands.",
};

const flows = [
  {
    icon: MessageCircle,
    title: "Create a request",
    example: "O+ ragat chahiyo Lumbini Hospital Butwal urgent 2 pint 98XXXXXXXX",
    copy: "Blood group, units, hospital, district, urgency and phone are extracted — even from messy Roman Nepali.",
  },
  {
    icon: CheckCircle2,
    title: "Close it with DONE",
    example: "DONE",
    copy: "Matches the sender to their live request, flips the web page to FULFILLED and hides the number.",
  },
  {
    icon: Radio,
    title: "Register as a donor",
    example: "Register donor A+ Kathmandu",
    copy: "Adds you to the donor registry with your group and district, and the 90-day cooldown applied.",
  },
];

export default async function WhatsAppPage() {
  let delivery: Awaited<ReturnType<typeof getAlertDeliverySummary>> | null = null;
  try {
    delivery = await getAlertDeliverySummary();
  } catch {
    delivery = null;
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
        {BOT_LINK && BOT_DISPLAY ? (
          <div className="grid gap-10 lg:grid-cols-[1fr_360px] lg:gap-14">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-safe-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-safe">
                <MessageCircle className="h-3 w-3" /> Live on WhatsApp
              </p>
              <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
                Send one message.
                <br className="hidden sm:block" /> It becomes a live request.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
                The bot reads the message people already know how to send, posts
                it to the live board, and keeps the page and the chat in sync.
                There is nothing to install and no account to create.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={BOT_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-blood text-[13px]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Open WhatsApp · {BOT_DISPLAY}
                </a>
                <Link href="/request" className="btn btn-outline text-[13px]">
                  Post on the web instead <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-7 space-y-3">
                {flows.map((flow) => (
                  <div
                    key={flow.title}
                    className="flex gap-3 rounded-xl border border-line bg-white p-4"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blood-soft text-blood">
                      <flow.icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[13px] font-bold text-ink">{flow.title}</p>
                      <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                        {flow.copy}
                      </p>
                      <p className="mt-2 rounded-md bg-paper px-2 py-1 font-mono text-[10.5px] leading-relaxed text-ink-soft">
                        {flow.example}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <aside className="space-y-4">
              <div className="card p-5">
                <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                  <ShieldCheck className="h-3.5 w-3.5" /> What you can count on
                </p>
                <ul className="mt-3 space-y-2.5 text-[12px] leading-relaxed text-ink-soft">
                  <li>Every message in the chat is answered by the bot itself.</li>
                  <li>A request is live on the board the moment it is accepted.</li>
                  <li>Reply DONE and the contact number disappears immediately.</li>
                  <li>Your number is never shown on the board or to donors.</li>
                </ul>
              </div>

              <div className="card p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                  Number
                </p>
                <p className="tabular mt-2 text-lg font-extrabold text-ink">
                  {BOT_DISPLAY}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                  This is the only number RagatLive uses. Messages from any other
                  number are not from this project.
                </p>
              </div>

              <div className="card p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                  Configuration status
                </p>
                <ul className="mt-3 space-y-1.5 text-[12px] leading-relaxed text-ink-soft">
                  {CONFIG_ROWS.map((row) => (
                    <li key={row.label} className="flex items-center justify-between gap-2">
                      <span>{row.label}</span>
                      <span className={row.ok ? "font-semibold text-safe" : "font-semibold text-urgent"}>
                        {row.ok ? "ready" : "missing"}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">
                  Alerts template: {ALERTS.template ?? "not set"} · language {ALERTS.language} · up to {ALERTS.maxPerRequest} donors per request.
                </p>
                {delivery ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                    Delivery (aggregated, no secrets): {delivery.tracked} tracked · {delivery.sent} sent · {delivery.delivered} delivered · {delivery.read} read · {delivery.failed} failed · {delivery.pending} pending.
                  </p>
                ) : null}
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                  Full aggregate (no secrets): /api/health.
                </p>
              </div>
            </aside>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-[1fr_360px] lg:gap-14">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-urgent">
                <Droplet className="h-3 w-3" /> Not connected to a number yet
              </p>
              <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
                The WhatsApp bot
                <br className="hidden sm:block" /> has no number yet.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
                We would rather say this plainly than show a number that does not
                answer. The web flow works today: post a request, watch it live,
                and close it with the last four digits of your number.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/request" className="btn btn-blood text-[13px]">
                  <Droplet className="h-4 w-4" />
                  Post a request on the web
                </Link>
                <Link href="/" className="btn btn-outline text-[13px]">
                  See the live board
                </Link>
              </div>

              <div className="mt-7 card p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                  What works today
                </p>
                <ul className="mt-3 space-y-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                  <li className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
                    Post a request in four fields and share one live link.
                  </li>
                  <li className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
                    Mark it fulfilled and the contact number is hidden everywhere.
                  </li>
                  <li className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
                    Register as a donor with your group and district, privately.
                  </li>
                  <li className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
                    Requests expire on their own after 24 hours.
                  </li>
                </ul>
              </div>
            </div>

            <aside className="space-y-4">
              <div className="card p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                  Why this page says so
                </p>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
                  A blood request is urgent. A phone number that nobody answers
                  wastes the one thing a family at the hospital gate cannot spare,
                  so we only display a WhatsApp number once it is really live.
                </p>
                <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                  If you are helping run RagatLive and want the bot enabled, point
                  Meta&apos;s Cloud API at{" "}
                  <span className="font-mono text-[11px] text-ink">
                    /api/webhooks/whatsapp
                  </span>{" "}
                  and set{" "}
                  <span className="font-mono text-[11px] text-ink">
                    WHATSAPP_BOT_NUMBER
                  </span>
                  .
                </p>
              </div>

              <div className="card p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                  Configuration status
                </p>
                <ul className="mt-3 space-y-1.5 text-[12px] leading-relaxed text-ink-soft">
                  {CONFIG_ROWS.map((row) => (
                    <li key={row.label} className="flex items-center justify-between gap-2">
                      <span>{row.label}</span>
                      <span className={row.ok ? "font-semibold text-safe" : "font-semibold text-urgent"}>
                        {row.ok ? "ready" : "missing"}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">
                  Alerts template: {ALERTS.template ?? "not set"} · language {ALERTS.language} · up to {ALERTS.maxPerRequest} donors per request.
                </p>
                {delivery ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                    Delivery (aggregated, no secrets): {delivery.tracked} tracked · {delivery.sent} sent · {delivery.delivered} delivered · {delivery.read} read · {delivery.failed} failed · {delivery.pending} pending.
                  </p>
                ) : null}
              </div>
            </aside>
          </div>
        )}

        {DISCORD_INVITE && (
          <section
            id="discord"
            className="card mt-12 overflow-hidden border-[#5865F2]/25"
          >
            <div className="grid gap-6 bg-gradient-to-br from-[#5865F2]/5 via-white to-white p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
              <div className="flex gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#5865F2] text-white">
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden
                    className="h-6 w-6"
                  >
                    <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .079.009c.12.099.246.198.373.292a.077.077 0 0 1-.006.128 12.3 12.3 0 0 1-1.873.891.077.077 0 0 0-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.029 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.055c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.029ZM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.956 2.419-2.157 2.419Zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.946 2.419-2.157 2.419Z" />
                  </svg>
                </span>
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-ink">
                    RagatLive on Discord
                  </h2>
                  <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-ink-soft">
                    Add the bot to your own Discord server. Members can post a
                    request, check its status, close it, register as a donor, and
                    manage availability with slash commands. The bot asks for the
                    minimum permissions and never reads normal chat.
                  </p>
                  <p className="mt-2 text-[11.5px] text-ink-soft">
                    Commands: /need · /status · /done · /donor · /available ·
                    /pause · /donated · /public
                  </p>
                </div>
              </div>

              <a
                href={DISCORD_INVITE}
                target="_blank"
                rel="noopener noreferrer"
                className="btn min-h-12 justify-center bg-[#5865F2] px-5 text-[14px] text-white hover:bg-[#4752c4]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden
                  className="h-4 w-4"
                >
                  <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .079.009c.12.099.246.198.373.292a.077.077 0 0 1-.006.128 12.3 12.3 0 0 1-1.873.891.077.077 0 0 0-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.029 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.055c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.029ZM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.956 2.419-2.157 2.419Zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.946 2.419-2.157 2.419Z" />
                </svg>
                Add to your server
              </a>
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
