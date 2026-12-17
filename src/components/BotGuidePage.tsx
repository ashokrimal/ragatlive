import { Fragment } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  ShieldCheck,
  Terminal,
} from "lucide-react";

export interface BotCommand {
  command: string;
  what: string;
  group?: string;
}

export interface BotGuideProps {
  channel: "telegram" | "discord";
  badge: string;
  title: string;
  lead: string;
  accent: string;
  icon: "telegram" | "discord";
  /** Public entry link. Null when the deployment has no bot configured. */
  action: { href: string; label: string } | null;
  missing: string;
  steps: string[];
  commands: BotCommand[];
  examples: string[];
  notes: string[];
}

function ChannelIcon({
  kind,
  className = "h-5 w-5",
}: {
  kind: "telegram" | "discord";
  className?: string;
}) {
  if (kind === "telegram") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
        <path d="M21.94 4.4 18.9 19.1c-.23 1.02-.84 1.27-1.7.79l-4.7-3.47-2.27 2.19c-.25.25-.46.46-.94.46l.33-4.78 8.7-7.86c.38-.34-.08-.53-.58-.2L6.98 12.9 2.3 11.44c-1.02-.32-1.04-1.02.21-1.51l17.9-6.9c.85-.31 1.6.2 1.53 1.37Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .079.009c.12.099.246.198.373.292a.077.077 0 0 1-.006.128 12.3 12.3 0 0 1-1.873.891.077.077 0 0 0-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.029 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.055c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.029ZM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.956 2.419-2.157 2.419Zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.333-.946 2.419-2.157 2.419Z" />
    </svg>
  );
}

export function BotGuidePage({
  channel,
  badge,
  title,
  lead,
  accent,
  icon,
  action,
  missing,
  steps,
  commands,
  examples,
  notes,
}: BotGuideProps) {
  const other = channel === "telegram" ? "discord" : "telegram";

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12"
    >
      <div className="grid gap-10 [&>*]:min-w-0 lg:grid-cols-[1fr_360px] lg:gap-14">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-canvas px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
            <ChannelIcon kind={icon} className="h-3 w-3" /> {badge}
          </p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
            {lead}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            {action ? (
              <a
                href={action.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`btn min-h-11 px-4 text-[13px] text-white ${accent}`}
              >
                <ChannelIcon kind={icon} className="h-4 w-4" />
                {action.label}
              </a>
            ) : (
              <p className="rounded-lg border border-line bg-paper px-3 py-2.5 text-[12px] text-ink-soft">
                {missing}
              </p>
            )}
            <Link href="/bots" className="btn btn-outline min-h-11 px-4 text-[13px]">
              All bot channels <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <section className="mt-8">
            <h2 className="text-lg font-extrabold text-ink">Start here</h2>
            <ol className="mt-3 space-y-2">
              {steps.map((step, index) => (
                <li
                  key={step}
                  className="flex gap-3 rounded-xl border border-line bg-white p-3.5 text-[12.5px] leading-relaxed text-ink-soft"
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-canvas text-[11px] font-extrabold text-ink">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-8">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
              <Terminal className="h-4 w-4 text-blood" /> Commands
            </h2>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
              {commands.map((item, index) => {
                const showGroup =
                  item.group &&
                  (index === 0 || commands[index - 1]?.group !== item.group);
                return (
                  <Fragment key={item.command}>
                    {showGroup ? (
                      <li className="bg-canvas px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                        {item.group}
                      </li>
                    ) : null}
                    <li className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                      <code className="shrink-0 break-words font-mono text-[12px] font-semibold text-ink">
                        {item.command}
                      </code>
                      <span className="text-[12px] leading-relaxed text-ink-soft">
                        {item.what}
                      </span>
                    </li>
                  </Fragment>
                );
              })}
            </ul>
          </section>

          <section className="mt-8">
            <h2 className="text-lg font-extrabold text-ink">Examples</h2>
            <div className="mt-3 rounded-xl border border-line bg-paper p-4">
              <ul className="space-y-2">
                {examples.map((example) => (
                  <li
                    key={example}
                    className="break-words font-mono text-[11.5px] leading-relaxed text-ink-soft"
                  >
                    {example}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="card p-5">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
              <ShieldCheck className="h-3.5 w-3.5" /> Safety
            </p>
            <ul className="mt-3 space-y-2.5 text-[12px] leading-relaxed text-ink-soft">
              {notes.map((note) => (
                <li key={note} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-safe" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
              Other channel
            </p>
            <Link
              href={`/${other}`}
              className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-blood underline underline-offset-4"
            >
              How to use {other === "telegram" ? "Telegram" : "Discord"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <p className="mt-3 text-[11.5px] leading-relaxed text-ink-soft">
              Prefer the website?{" "}
              <Link href="/" className="font-semibold text-ink underline">
                Open the live board
              </Link>{" "}
              or{" "}
              <Link href="/request" className="font-semibold text-ink underline">
                post a request
              </Link>
              .
            </p>
          </div>

          <div className="card p-5">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.11em] text-ink-soft">
              <MessageCircle className="h-3.5 w-3.5" /> Need help?
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
              Send <code className="font-mono font-semibold text-ink">/help</code>{" "}
              in the chat. For a medical emergency, call the hospital or a blood
              bank first.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
