"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  Send,
  ShieldCheck,
} from "lucide-react";

import { plainExampleText } from "@/shared/bot-text";
import { useLang } from "./LanguageProvider";

export interface BotLinks {
  whatsapp: { href: string; display: string } | null;
  telegram: { href: string; handle: string } | null;
  discord: string | null;
}

function DiscordMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .079.009c.12.099.246.198.373.292a.077.077 0 0 1-.006.128 12.3 12.3 0 0 1-1.873.891.077.077 0 0 0-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.029 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.055c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.029ZM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.956 2.419-2.157 2.419Zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.946 2.419-2.157 2.419Z" />
    </svg>
  );
}

function Status({ live }: { live: boolean }) {
  const { t } = useLang();
  return (
    <span
      className={
        live
          ? "inline-flex items-center gap-1.5 rounded-full bg-safe-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-safe"
          : "inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft"
      }
    >
      <span
        className={
          live
            ? "h-1.5 w-1.5 rounded-full bg-safe"
            : "h-1.5 w-1.5 rounded-full bg-ink-soft/40"
        }
      />
      {live ? t.bots.beta : t.bots.notConfigured}
    </span>
  );
}

function ChannelCard({
  title,
  tagline,
  icon,
  status,
  steps,
  examples,
  action,
  accent,
  note,
}: {
  title: string;
  tagline: string;
  icon: ReactNode;
  status: boolean;
  steps: readonly string[];
  examples: string[];
  action: { href: string; label: string } | null;
  accent: string;
  note?: string;
}) {
  const { t } = useLang();
  const [copiedExample, setCopiedExample] = useState<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );

  async function copyExample(example: string) {
    try {
      await navigator.clipboard.writeText(plainExampleText(example));
      setCopiedExample(example);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopiedExample(null), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <article className="card flex flex-col p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white ${accent}`}
          >
            {icon}
          </span>
          <div className="min-w-0">
            <h2 className="break-words text-lg font-extrabold tracking-tight text-ink">
              {title}
            </h2>
            <p className="break-words text-[11.5px] text-ink-soft">{tagline}</p>
          </div>
        </div>
        <Status live={status} />
      </div>

      <ol className="mt-5 space-y-2">
        {steps.map((step, index) => (
          <li
            key={step}
            className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft"
          >
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-canvas text-[10px] font-extrabold text-ink">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      {note && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] leading-relaxed text-ink">
          {note}
        </p>
      )}

      <div className="mt-4 rounded-xl border border-line bg-paper p-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">
          {t.bots.tryMessage}
        </p>
        <ul className="mt-2 space-y-1.5">
          {examples.map((example) => {
            const copied = copiedExample === example;
            return (
              <li key={example}>
                <button
                  type="button"
                  onClick={() => void copyExample(example)}
                  aria-label={`${example}. ${t.bots.copyExampleAria}`}
                  className="flex min-h-11 w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left font-mono text-[11px] leading-relaxed text-ink-soft transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blood"
                >
                  <span className="min-w-0 flex-1 break-words">{example}</span>
                  <span
                    className={
                      "flex shrink-0 items-center gap-1 font-sans text-[10px] font-bold uppercase tracking-wide " +
                      (copied ? "text-safe" : "text-ink-soft")
                    }
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" aria-hidden />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden />
                    )}
                    {copied ? t.bots.copied : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-auto pt-5">
        {action ? (
          <a
            href={action.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`btn min-h-11 w-full justify-center px-4 text-[13px] text-white ${accent}`}
          >
            {action.label} <ArrowRight className="h-4 w-4" />
          </a>
        ) : (
          <p className="rounded-lg border border-line bg-paper px-3 py-2.5 text-center text-[11.5px] text-ink-soft">
            {t.bots.notConnected}
          </p>
        )}
      </div>
    </article>
  );
}

export function BotsPageClient({ links }: { links: BotLinks }) {
  const { t } = useLang();
  const b = t.bots;

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
      <section>
        <p className="inline-flex items-center gap-2 rounded-full bg-blood-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
          <MessageCircle className="h-3 w-3" /> {b.eyebrow}
        </p>
        <h1 className="mt-3 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
          {b.title}
        </h1>
        <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
          {b.lead}
        </p>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
          {b.betaNote}
        </p>
      </section>

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <ChannelCard
          title={b.whatsapp.name}
          tagline={links.whatsapp ? links.whatsapp.display : b.whatsapp.tagline}
          icon={<MessageCircle className="h-5 w-5" />}
          status={Boolean(links.whatsapp)}
          accent="bg-[#075E54]"
          steps={b.whatsapp.steps}
          examples={[
            "O+ 2 units Lumbini Hospital Butwal urgent 98XXXXXXXX",
            "Register donor A+ Kathmandu",
            "DONE",
          ]}
          action={
            links.whatsapp
              ? { href: links.whatsapp.href, label: b.whatsapp.action }
              : null
          }
        />

        <ChannelCard
          title={b.telegram.name}
          tagline={links.telegram ? links.telegram.handle : b.telegram.tagline}
          icon={<Send className="h-5 w-5" />}
          status={Boolean(links.telegram)}
          accent="bg-[#1B6E96]"
          steps={b.telegram.steps}
          examples={[
            "O+ ragat chahiyo Bir Hospital Kathmandu 98XXXXXXXX",
            "/done",
            "/available",
          ]}
          action={
            links.telegram
              ? { href: links.telegram.href, label: b.telegram.action }
              : null
          }
        />

        <ChannelCard
          title={b.discord.name}
          tagline={b.discord.tagline}
          icon={<DiscordMark />}
          status={Boolean(links.discord)}
          accent="bg-[#5865F2]"
          steps={b.discord.steps}
          note={b.discord.note}
          examples={[
            "/need message: O+ 2 units Bir Hospital 98XXXXXXXX",
            "/status",
            "/donor phone: 98XXXXXXXX blood_group: O+ district: Kathmandu",
          ]}
          action={
            links.discord
              ? { href: links.discord, label: b.discord.action }
              : null
          }
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px]">
        <span className="text-ink-soft">How to use:</span>
        <Link href="/telegram" className="font-semibold text-blood underline underline-offset-4">
          Telegram guide
        </Link>
        <Link href="/discord" className="font-semibold text-blood underline underline-offset-4">
          Discord guide
        </Link>
        <Link href="/whatsapp" className="font-semibold text-blood underline underline-offset-4">
          WhatsApp guide
        </Link>
      </div>

      <section className="card mt-6 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
          <ShieldCheck className="h-4 w-4 text-safe" /> {b.worksTitle}
        </h2>
        <ul className="mt-3 grid gap-2 text-[12.5px] leading-relaxed text-ink-soft sm:grid-cols-2">
          {b.works.map((item) => (
            <li key={item} className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[12px] leading-relaxed text-ink-soft">
          {b.commandNote}
        </p>
        <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
          {b.replyPrivacy}
        </p>
        <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
          {b.phoneNote}
        </p>
        <p className="mt-3 text-[12px] text-ink-soft">
          {b.setup}{" "}
          <Link
            href="/whatsapp"
            className="font-semibold text-blood underline underline-offset-4"
          >
            {b.setupLink}
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
