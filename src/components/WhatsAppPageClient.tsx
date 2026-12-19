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
  config: WhatsAppConfigRow[];
  alerts: WhatsAppAlerts;
  delivery: WhatsAppDelivery | null;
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
              <br className="hidden sm:block" />{" "}{b.heroTitleLine2}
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
              <br className="hidden sm:block" />{" "}{b.offlineTitleLine2}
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

    </main>
  );
}
