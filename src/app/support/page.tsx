import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Heart,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  SUPPORTERS,
  SUPPORTER_TIERS,
  TIER_RANK,
} from "@/data/supporters";
import { REPO_NAME, REPO_OWNER, REPO_URL } from "@/lib/contributors";

export const metadata: Metadata = {
  title: "Support the project",
  description:
    "RagatLive is free and open source. Help fund hosting, WhatsApp/SMS costs and the domain so it keeps running for every family that needs blood.",
  alternates: { canonical: "/support" },
  openGraph: {
    title: "Support RagatLive",
    description:
      "Fund the servers, messaging and domain that keep RagatLive free for everyone in Nepal.",
    url: "/support",
  },
};

const DONATION_LINKS = [
  {
    label: "GitHub Sponsors",
    href: `https://github.com/sponsors/${REPO_OWNER}`,
    description: "Monthly or one-time, through GitHub. Recurring support is the most useful.",
    primary: true,
  },
  {
    label: "Ko-fi",
    href: "https://ko-fi.com/ashokrimal",
    description: "One-time tip, no account required for the donor.",
    primary: false,
  },
  {
    label: "Buy Me a Coffee",
    href: "https://buymeacoffee.com/ashokrimal",
    description: "Small one-time contribution.",
    primary: false,
  },
];

const SHARE_LINKS = [
  {
    label: "WhatsApp",
    href: `https://wa.me/?text=${encodeURIComponent(
      "RagatLive — free, open-source blood coordination for Nepal. Post a request or register as a donor: " + REPO_URL,
    )}`,
  },
  {
    label: "X / Twitter",
    href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      "RagatLive — free, open-source blood coordination for Nepal. " + REPO_URL,
    )}`,
  },
  {
    label: "Facebook",
    href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      "RagatLive — free, open-source blood coordination for Nepal. " + REPO_URL,
    )}`.replace("twitter.com", "facebook.com/sharer/sharer.php?u="),
  },
];

export default function SupportPage() {
  const supporters = [...SUPPORTERS].sort(
    (a, b) =>
      TIER_RANK[b.tier] - TIER_RANK[a.tier] || b.date.localeCompare(a.date),
  );

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="hero-grid relative overflow-hidden bg-ink text-white">
          <div className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.11em] text-white/80">
              <Heart className="h-3.5 w-3.5 text-red-300" fill="currentColor" />
              Fund the project · open source
            </div>
            <h1 className="mt-5 text-[2.3rem] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
              Keep RagatLive free for every family.
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-300">
              RagatLive is free to use and MIT licensed. Hosting, the database,
              WhatsApp/SMS delivery and the domain are not. Your contribution
              keeps the board online, the messages flowing and the contact
              numbers hidden when a request closes.
            </p>

            <dl className="mt-8 grid max-w-xl grid-cols-3 gap-3">
              {[
                { label: "Supporters", value: supporters.length },
                { label: "Supporters", value: REPO_NAME },
                { label: "License", value: "MIT" },
              ].map((item) => (
                <div
                  key={item.label}
                  key={item.label}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                >
                  <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    {item.label}
                  </dt>
                  <dd className="tabular mt-1 truncate text-xl font-extrabold text-white">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex flex-wrap gap-2">
              <a
                href={DONATION_LINKS[0].href}
                target="_blank"
                rel="noopener noreferrer"
                className="btn min-h-11 bg-white px-4 text-[14px] text-ink hover:bg-slate-100"
              >
                <Heart className="h-4 w-4 text-blood" fill="currentColor" />
                Donate
              </a>
              <Link
                href="#share"
                className="btn min-h-11 border border-white/20 bg-white/5 px-4 text-[14px] text-white hover:bg-white/10"
              >
                <Share2 className="h-4 w-4" />
                Share the project
              </Link>
            </div>
          </div>
        </section>

        {/* Why support */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              Where the money goes
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              Real costs, real impact
            </h2>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {[
                {
                  title: "Hosting & database",
                  copy: "Keeps the live board, request store and donor matching online 24/7 across Nepal.",
                },
                {
                  title: "Messaging",
                  copy: "Funds WhatsApp/SMS delivery of compatible-donor alerts during emergencies.",
                },
                {
                  title: "Domain & upkeep",
                  copy: "Pays for the domain, TLS and the small fixes that keep the site fast on 3G.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-100 bg-paper/70 p-5"
                >
                  <h3 className="text-[15px] font-bold text-ink">{item.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
                    {item.copy}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-[13px] text-slate-500">
              RagatLive is run by volunteers. No one is paid; 100% of
              contributions go to keeping the service running. You can also help
              without money — see the{" "}
              <Link href="/contributors" className="font-semibold text-blood hover:underline">
                contributors page
              </Link>
              .
            </p>
          </div>
        </section>

        {/* Donate */}
        <section className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              Donate
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              Choose how to give
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              Every contribution, large or small, keeps the network alive. Pick
              the channel that works for you.
            </p>

            <ul className="mt-6 grid gap-3 md:grid-cols-3">
              {DONATION_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={
                      "block rounded-xl border p-5 transition-colors hover:border-slate-300 " +
                      (link.primary
                        ? "border-blood/30 bg-blood-soft/40"
                        : "border-slate-200 bg-paper/70")
                    }
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-[15px] font-bold text-ink">{link.label}</h3>
                    {link.primary && (
                      <span className="rounded-full bg-blood px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                        Recommended
                      </span>
                    )}
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
                      {link.description}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-blood">
                      Donate <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>

            <p className="mt-6 text-[12px] text-slate-400">
              After donating, email the project maintainer or open a GitHub
              issue to be listed as a supporter below. Listing is opt-in — your
              name appears only if you choose.
            </p>
          </div>
        </section>

        {/* Share */}
        <section id="share" className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              Share
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              Spread the word
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              Sharing is the most powerful support. One post can put RagatLive in
              front of a family that needs it tomorrow.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              {SHARE_LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn min-h-10 border border-slate-200 bg-paper px-4 text-[13px] text-ink hover:border-slate-300 hover:bg-white"
                >
                  <Share2 className="h-4 w-4 text-blood" />
                  {link.label}
                </a>
              ))}
              <CopyLinkButton url={REPO_URL} />
            </div>
          </div>
        </section>

        {/* Supporters */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
                  Supporters
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                  People funding RagatLive
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Opt-in only · {supporters.length} supporter
                {supporters.length === 1 ? "" : "s"}
              </p>
            </div>

            {supporters.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-paper/60 p-8 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-[14px] font-semibold text-ink">
                  Be the first supporter
                </p>
                <p className="mt-1 text-[13px] text-slate-500">
                  Your name can appear here if you choose to be listed when you
                  donate.
                </p>
              </div>
            ) : (
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {supporters.map((s) => {
                  const tier = SUPPORTER_TIERS[s.tier];
                  return (
                    <li
                      key={s.name + s.date}
                      className="rounded-xl border border-slate-200 bg-paper/70 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          {s.url ? (
                            <a
                              href={s.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="truncate text-[14px] font-bold text-ink hover:text-blood"
                            >
                              {s.name}
                            </a>
                          ) : (
                            <p className="truncate text-[14px] font-bold text-ink">
                              {s.name}
                            </p>
                          )}
                          {s.message && (
                            <p className="mt-1 text-[12px] italic text-slate-500">
                              &ldquo;{s.message}&rdquo;
                            </p>
                          )}
                        </div>
                        <span
                          className={
                            "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide " +
                            tier.color
                          }
                        >
                          {tier.color}
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] text-slate-400">
                        {new Date(s.date).toLocaleDateString("en-GB", {
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink px-5 py-4 text-white">
              <p className="text-[13px] text-slate-300">
                <Users className="mr-1.5 inline h-4 w-4 text-red-300" />
                Want your name here? Donate, then opt in to be listed.
              </p>
              <a
                href={DONATION_LINKS[0].href}
                target="_blank"
                rel="noopener noreferrer"
                className="btn min-h-10 bg-white px-4 text-[13px] text-ink hover:bg-slate-100"
              >
                <Heart className="h-4 w-4 text-blood" fill="currentColor" />
                Become a supporter
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}