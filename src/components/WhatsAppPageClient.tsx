"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Droplet,
  MessageCircle,
  Radio,
  ShieldCheck,
} from "lucide-react";

import { fill } from "@/shared/i18n";
import { useLang } from "./LanguageProvider";

export type WhatsAppConfigKey =
  | "webhook"
  | "verify"
  | "access"
  | "phoneId"
  | "botNumber"
  | "alerts";

export interface WhatsAppConfigRow {
  key: WhatsAppConfigKey;
  ok: boolean;
}

export interface WhatsAppAlerts {
  template: string | null;
  language: string;
  maxPerRequest: number;
}

export interface WhatsAppDelivery {
  tracked: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  pending: number;
}

interface WhatsAppPageClientProps {
  bot: { href: string; display: string } | null;
  discordInvite: string | null;
  config: WhatsAppConfigRow[];
  alerts: WhatsAppAlerts;
  delivery: WhatsAppDelivery | null;
}

function DiscordMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .079.009c.12.099.246.198.373.292a.077.077 0 0 1-.006.128 12.3 12.3 0 0 1-1.873.891.077.077 0 0 0-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.029 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.055c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.029ZM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.956 2.419-2.157 2.419Zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.946 2.419-2.157 2.419Z" />
    </svg>
  );
}

function ConfigList({
  rows,
  alerts,
  delivery,
  showHealthLine = false,
}: {
  rows: WhatsAppConfigRow[];
  alerts: WhatsAppAlerts;
  delivery: WhatsAppDelivery | null;
  showHealthLine?: boolean;
}) {
  const { t } = useLang();
  const b = t.whatsappPage;

  return (
    <>
      <ul className="mt-3 space-y-1.5 text-[12px] leading-relaxed text-ink-soft">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center justify-between gap-2">
            <span>{b.config[row.key]}</span>
            <span
              className={
                row.ok
                  ? "font-semibold text-safe"
                  : "font-semibold text-urgent"
              }
            >
              {row.ok ? b.ready : b.missing}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">
        {fill(b.alertsLine, {
          template: alerts.template ?? b.notSet,
          language: alerts.language,
          max: alerts.maxPerRequest,
        })}
      </p>
      {delivery ? (
        <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
          {fill(b.deliveryLine, {
            tracked: delivery.tracked,
            sent: delivery.sent,
            delivered: delivery.delivered,
            read: delivery.read,
            failed: delivery.failed,
            pending: delivery.pending,
          })}
        </p>
      ) : null}
      {showHealthLine ? (
        <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
          {b.healthLine}
        </p>
      ) : null}
    </>
  );
}

export function WhatsAppPageClient({
  bot,
  discordInvite,
  config,
  alerts,
  delivery,
}: WhatsAppPageClientProps) {
  const { t } = useLang();
  const b = t.whatsappPage;

  const flows = [
    {
      icon: MessageCircle,
      title: b.flows.createTitle,
      example: b.flows.createExample,
      copy: b.flows.createCopy,
    },
    {
      icon: CheckCircle2,
      title: b.flows.doneTitle,
      example: b.flows.doneExample,
      copy: b.flows.doneCopy,
    },
    {
      icon: Radio,
      title: b.flows.donorTitle,
      example: b.flows.donorExample,
      copy: b.flows.donorCopy,
    },
  ];

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
      {bot ? (
        <div className="grid gap-10 [&>*]:min-w-0 lg:grid-cols-[1fr_360px] lg:gap-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-safe-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-safe">
              <MessageCircle className="h-3 w-3" /> {b.liveBadge}
            </p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
              {b.heroTitleLine1}
              <br className="hidden sm:block" /> {b.heroTitleLine2}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
              {b.heroLead}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={bot.href}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-blood text-[13px]"
              >
                <MessageCircle className="h-4 w-4" />
                {fill(b.openWhatsapp, { number: bot.display })}
              </a>
              <Link href="/request" className="btn btn-outline text-[13px]">
                {b.postOnWeb} <ArrowRight className="h-4 w-4" />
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
                <ShieldCheck className="h-3.5 w-3.5" /> {b.trustTitle}
              </p>
              <ul className="mt-3 space-y-2.5 text-[12px] leading-relaxed text-ink-soft">
                {b.trust.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="card p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                {b.numberTitle}
              </p>
              <p className="tabular mt-2 text-lg font-extrabold text-ink">
                {bot.display}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                {b.numberNote}
              </p>
            </div>

            <div className="card p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                {b.configTitle}
              </p>
              <ConfigList
                rows={config}
                alerts={alerts}
                delivery={delivery}
                showHealthLine
              />
            </div>
          </aside>
        </div>
      ) : (
        <div className="grid gap-10 [&>*]:min-w-0 lg:grid-cols-[1fr_360px] lg:gap-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-urgent">
              <Droplet className="h-3 w-3" /> {b.offlineBadge}
            </p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
              {b.offlineTitleLine1}
              <br className="hidden sm:block" /> {b.offlineTitleLine2}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
              {b.offlineLead}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/request" className="btn btn-blood text-[13px]">
                <Droplet className="h-4 w-4" />
                {b.postRequest}
              </Link>
              <Link href="/" className="btn btn-outline text-[13px]">
                {b.seeBoard}
              </Link>
            </div>

            <div className="mt-7 card p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                {b.worksTitle}
              </p>
              <ul className="mt-3 space-y-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                {b.works.map((item) => (
                  <li key={item} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                {t.bots.commandNote}
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
                {t.bots.replyPrivacy}
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
                {t.bots.phoneNote}
              </p>
            </div>
          </div>

          <aside className="space-y-4">
            <div className="card p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                {b.whyTitle}
              </p>
              <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
                {b.whyBody}
              </p>
              <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                {fill(b.whySetup, {
                  endpoint: "/api/webhooks/whatsapp",
                  env: "WHATSAPP_BOT_NUMBER",
                })}
              </p>
            </div>

            <div className="card p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
                {b.configTitle}
              </p>
              <ConfigList rows={config} alerts={alerts} delivery={delivery} />
            </div>
          </aside>
        </div>
      )}

      {discordInvite ? (
        <section
          id="discord"
          className="card mt-12 overflow-hidden border-[#5865F2]/25"
        >
          <div className="grid gap-6 bg-gradient-to-br from-[#5865F2]/5 via-white to-white p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
            <div className="flex gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#5865F2] text-white">
                <DiscordMark className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-ink">
                  {b.discordTitle}
                </h2>
                <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-ink-soft">
                  {b.discordBody}
                </p>
                <p className="mt-2 text-[11.5px] text-ink-soft">
                  {b.discordCommands}
                </p>
              </div>
            </div>

            <a
              href={discordInvite}
              target="_blank"
              rel="noopener noreferrer"
              className="btn min-h-12 justify-center bg-[#5865F2] px-5 text-[14px] text-white hover:bg-[#4752c4]"
            >
              <DiscordMark className="h-4 w-4" />
              {b.discordAction}
            </a>
          </div>
        </section>
      ) : null}
    </main>
  );
}
