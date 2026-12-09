import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  Send,
  ShieldCheck,
} from "lucide-react";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  discordBotInvite,
  telegramBot,
  whatsappBot,
} from "@/server/bot-links";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bot channels",
  description:
    "Use RagatLive on WhatsApp, Telegram or Discord. Post a blood request, close it, register as a donor and manage availability from the chat you already use.",
};

function DiscordMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .079.009c.12.099.246.198.373.292a.077.077 0 0 1-.006.128 12.3 12.3 0 0 1-1.873.891.077.077 0 0 0-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.029 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.055c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.029ZM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.956 2.419-2.157 2.419Zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.946 2.419-2.157 2.419Z" />
    </svg>
  );
}

function Status({ live }: { live: boolean }) {
  return (
    <span
      className={
        live
          ? "inline-flex items-center gap-1.5 rounded-full bg-safe-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-safe"
          : "inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft"
      }
    >
      <span
        className={live ? "h-1.5 w-1.5 rounded-full bg-safe" : "h-1.5 w-1.5 rounded-full bg-ink-soft/40"}
      />
      {live ? "Live" : "Not configured"}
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
}: {
  title: string;
  tagline: string;
  icon: ReactNode;
  status: boolean;
  steps: string[];
  examples: string[];
  action: { href: string; label: string } | null;
  accent: string;
}) {
  return (
    <article className="card flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white ${accent}`}
          >
            {icon}
          </span>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-ink">{title}</h2>
            <p className="text-[11.5px] text-ink-soft">{tagline}</p>
          </div>
        </div>
        <Status live={status} />
      </div>

      <ol className="mt-5 space-y-2">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-canvas text-[10px] font-extrabold text-ink">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="mt-4 rounded-xl border border-line bg-paper p-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">
          Try a message
        </p>
        <ul className="mt-2 space-y-1.5">
          {examples.map((example) => (
            <li
              key={example}
              className="font-mono text-[11px] leading-relaxed text-ink-soft"
            >
              {example}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto pt-5">
        {action ? (
          <a
            href={action.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`btn min-h-11 w-full justify-center px-4 text-[13px] text-white ${accent} hover:opacity-90`}
          >
            {action.label} <ArrowRight className="h-4 w-4" />
          </a>
        ) : (
          <p className="rounded-lg border border-line bg-paper px-3 py-2.5 text-center text-[11.5px] text-ink-soft">
            This channel is not connected on this deployment yet.
          </p>
        )}
      </div>
    </article>
  );
}

export default function BotsPage() {
  const whatsapp = whatsappBot();
  const telegram = telegramBot();
  const discord = discordBotInvite();

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
        <section>
          <p className="inline-flex items-center gap-2 rounded-full bg-blood-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
            <MessageCircle className="h-3 w-3" /> One bot, three channels
          </p>
          <h1 className="mt-3 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
            Use RagatLive in the chat you already have.
          </h1>
          <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
            All three bots share the same brain. A request posted on WhatsApp,
            Telegram or Discord appears on the same live board. Close it from any
            channel and the contact number disappears everywhere.
          </p>
        </section>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <ChannelCard
            title="WhatsApp"
            tagline={whatsapp ? whatsapp.display : "Cloud API bot"}
            icon={<MessageCircle className="h-5 w-5" />}
            status={Boolean(whatsapp)}
            accent="bg-[#25D366]"
            steps={[
              "Open the chat with the RagatLive number.",
              "Send a request in your own words, or send DONE to close one.",
              "Register as a donor with your group and district.",
            ]}
            examples={[
              "O+ 2 units Lumbini Hospital Butwal urgent 98XXXXXXXX",
              "Register donor A+ Kathmandu",
              "DONE",
            ]}
            action={
              whatsapp
                ? { href: whatsapp.href, label: "Open WhatsApp" }
                : null
            }
          />

          <ChannelCard
            title="Telegram"
            tagline={telegram ? telegram.handle : "RagatLive bot"}
            icon={<Send className="h-5 w-5" />}
            status={Boolean(telegram)}
            accent="bg-[#229ED9]"
            steps={[
              "Open the bot and press Start.",
              "Send the same free-text request you would send on WhatsApp.",
              "Use /done, /status or /pause to manage your account.",
            ]}
            examples={[
              "O+ ragat chahiyo Bir Hospital Kathmandu 98XXXXXXXX",
              "/done",
              "/available",
            ]}
            action={
              telegram
                ? { href: telegram.href, label: "Open Telegram" }
                : null
            }
          />

          <ChannelCard
            title="Discord"
            tagline="Add the bot to your server"
            icon={<DiscordMark />}
            status={Boolean(discord)}
            accent="bg-[#5865F2]"
            steps={[
              "Add the bot to your server with the button below.",
              "Members use slash commands in any channel the bot can see.",
              "The bot asks for the minimum permissions and never reads normal chat.",
            ]}
            examples={[
              "/need message: O+ 2 units Bir Hospital 98XXXXXXXX",
              "/status",
              "/donor phone: 98XXXXXXXX blood_group: O+ district: Kathmandu",
            ]}
            action={
              discord
                ? { href: discord, label: "Add to your server" }
                : null
            }
          />
        </div>

        <section className="card mt-6 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <ShieldCheck className="h-4 w-4 text-safe" /> What works on every channel
          </h2>
          <ul className="mt-3 grid gap-2 text-[12.5px] leading-relaxed text-ink-soft sm:grid-cols-2">
            {[
              "Post a blood request and get a live link.",
              "Close a request with DONE; the contact number is hidden.",
              "Register as a donor with your blood group and district.",
              "Pause or resume alerts with PAUSE and AVAILABLE.",
              "Report a donation with DONATED and start the 90-day cooldown.",
              "Join the public donor directory with PUBLIC ON (opt-in).",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[12px] leading-relaxed text-ink-soft">
            A phone number is still required to post or register, because it is
            the only way a family can be called. On Discord and Telegram you type
            it in the message or command.
          </p>
          <p className="mt-3 text-[12px] text-ink-soft">
            Need the WhatsApp setup details?{" "}
            <Link
              href="/whatsapp"
              className="font-semibold text-blood underline underline-offset-4"
            >
              Open the WhatsApp page
            </Link>
            .
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
