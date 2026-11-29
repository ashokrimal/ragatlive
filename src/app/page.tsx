import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Droplet,
  MapPin,
  Megaphone,
  MessageCircle,
  Plus,
  Share2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { LiveBoard } from "@/components/LiveBoard";
import { AnimatedNumber, Reveal, Stagger, StaggerItem } from "@/components/Motion";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getStats, listRequests } from "@/lib/db";
import { toPublicRequest } from "@/lib/serialize";
import { timeAgo } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [requests, stats] = await Promise.all([listRequests(), getStats()]);
  const publicRequests = requests.map(toPublicRequest);
  const spotlight =
    requests.find((r) => r.status === "ACTIVE" && r.urgency === "CRITICAL") ??
    requests.find((r) => r.status === "ACTIVE");
  const botNumber = process.env.WHATSAPP_BOT_NUMBER ?? "+9779800000000";
  const botDisplay = "+977 98-0000-0000";

  return (
    <div className="min-h-screen">
      <SiteHeader />

      {/* Hero */}
      <section className="hero-grid relative overflow-hidden bg-ink text-white">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-16">
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
            <Stagger className="relative" delay={0.1} gap={0.09}>
              <StaggerItem>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] text-white/80">
                  <span className="live-dot text-red-400" />
                  Live blood network · 77 districts
                </div>
              </StaggerItem>

              <StaggerItem>
                <h1 className="mt-5 text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl">
                  Blood, found
                  <br />
                  in minutes.
                </h1>
              </StaggerItem>

              <StaggerItem>
                <p className="nepali mt-3 text-xl font-semibold text-red-300 sm:text-2xl">
                  रगत, मिनेटभरमै। स्टाटस, लाइभ।
                </p>
              </StaggerItem>

              <StaggerItem>
                <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-slate-300 sm:text-base">
                  Post a request from the web or a WhatsApp message. Share one live
                  link with your groups. The moment blood is arranged, the page
                  flips to{" "}
                  <span className="font-semibold text-green-400">FULFILLED</span> and
                  the family&apos;s phone number disappears.
                </p>
              </StaggerItem>

              <StaggerItem>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <Link
                    href="/request"
                    className="btn min-h-12 flex-1 bg-white px-5 text-[15px] text-ink transition-transform hover:-translate-y-0.5 hover:bg-slate-100 hover:shadow-lg active:translate-y-0 sm:flex-none"
                  >
                    <Droplet className="h-4 w-4 text-blood" fill="currentColor" />
                    Need blood now
                  </Link>
                  <Link
                    href="/donor"
                    className="btn min-h-12 flex-1 border border-white/20 bg-white/5 px-5 text-[15px] text-white transition-colors hover:border-white/30 hover:bg-white/10 sm:flex-none"
                  >
                    <Users className="h-4 w-4" />
                    Become a donor
                  </Link>
                </div>
              </StaggerItem>

              <StaggerItem>
                <a
                  href={`https://wa.me/${botNumber.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 text-[13px] text-slate-300 transition hover:text-white"
                >
                  <MessageCircle className="h-4 w-4 text-green-400" />
                  Or message the bot on WhatsApp
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[12px] text-white">
                    {botDisplay}
                  </span>
                </a>
              </StaggerItem>

              <StaggerItem>
                <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[12px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-400" /> No login, no app
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-green-400" /> Numbers hidden after close
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-3.5 w-3.5 text-green-400" /> Live sync in seconds
                  </span>
                </div>
              </StaggerItem>
            </Stagger>

            {/* Live board preview card */}
            <Reveal className="relative" delay={0.25} y={26}>
              <div className="absolute -inset-3 rounded-3xl bg-gradient-to-tr from-blood/30 via-transparent to-transparent blur-2xl" />
              <div className="relative rounded-2xl border border-white/15 bg-white p-5 text-ink shadow-2xl">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    On the board right now
                  </p>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blood-soft px-2 py-0.5 text-[10px] font-bold text-blood">
                    <span className="live-dot" /> LIVE
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {[
                    { value: stats.activeRequests, label: "Active" },
                    { value: stats.criticalRequests, label: "Critical" },
                    { value: stats.availableDonors, label: "Donors" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-100 bg-paper px-3 py-3"
                    >
                      <p className="tabular text-2xl font-extrabold leading-none text-ink">
                        <AnimatedNumber value={item.value} />
                      </p>
                      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </div>

                {spotlight && (
                  <div className="mt-4 rounded-xl border border-red-100 bg-blood-soft/70 p-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="grid h-10 w-12 place-items-center rounded-lg bg-white text-base font-extrabold text-blood shadow-sm">
                          {spotlight.bloodGroup}
                        </span>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-blood">
                            Critical · {spotlight.unitsNeeded} unit
                            {spotlight.unitsNeeded > 1 ? "s" : ""}
                          </p>
                          <p className="text-[13px] font-bold leading-tight text-ink">
                            {spotlight.hospitalName}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-500">
                        {timeAgo(spotlight.createdAt)}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {spotlight.city}, {spotlight.district}
                      </span>
                      <Link
                        href={`/r/${spotlight.shortCode}`}
                        className="inline-flex items-center gap-0.5 font-semibold text-blood"
                      >
                        View <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                )}

                <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                  <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-paper px-3 py-2 text-[12px] text-slate-700">
                    <span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      WhatsApp · 9841•••567
                    </span>
                    O+ ragat chahiyo Lumbini Hospital Butwal urgent 2 pint
                  </div>
                  <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#dcf8c6] px-3 py-2 text-[12px] text-slate-800">
                    <span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-green-800/70">
                      RagatLive bot
                    </span>
                    ✅ R482 is live. Reply DONE when blood is arranged.
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <LiveBoard initialRequests={publicRequests} initialStats={stats} />

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
        <Reveal className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
                Three steps, thirty seconds
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                Built for the hospital gate
              </h2>
            </div>
            <p className="max-w-sm text-sm text-slate-500">
              No passwords. No verification queue. Just a phone number and one
              live link everyone can trust.
            </p>
          </div>

          <Stagger className="mt-7 grid gap-4 md:grid-cols-3" gap={0.1}>
            {[
              {
                icon: Megaphone,
                title: "Post in 30 seconds",
                copy: "Fill four fields on the web, or send a messy WhatsApp message in Nepali, Roman Nepali or English. The parser extracts the rest.",
              },
              {
                icon: Share2,
                title: "Share one live link",
                copy: "ragat.live/r/R482 unfurls with the blood group, hospital and urgency in WhatsApp — and updates itself, no refresh needed.",
              },
              {
                icon: CheckCircle2,
                title: "Close it once, everywhere",
                copy: "Reply DONE on WhatsApp or tap Mark fulfilled. The board, the share link and donor alerts all stop instantly, and the number is hidden.",
              },
            ].map((item, index) => (
              <StaggerItem
                key={item.title}
                className="relative rounded-xl border border-slate-100 bg-paper/70 p-5 transition-colors hover:border-slate-200 hover:bg-paper"
              >
                <span className="absolute right-4 top-4 font-mono text-[11px] text-slate-300">
                  0{index + 1}
                </span>
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-white text-blood shadow-sm">
                  <item.icon className="h-[18px] w-[18px]" />
                </span>
                <h3 className="mt-3.5 text-[15px] font-bold text-ink">{item.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
                  {item.copy}
                </p>
              </StaggerItem>
            ))}
          </Stagger>
        </Reveal>
      </section>

      {/* CTA band */}
      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl bg-blood px-6 py-9 text-white sm:px-10 sm:py-11">
            <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border-[24px] border-white/10" />
            <div className="pointer-events-none absolute -bottom-24 right-24 h-52 w-52 rounded-full bg-white/5" />
            <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-red-100">
                  Emergency? Don&apos;t wait for a group reply.
                </p>
                <h2 className="mt-2 max-w-xl text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                  Post the request. Share the link. Stop the phone calls when it&apos;s done.
                </h2>
                <p className="mt-2 max-w-lg text-sm text-red-50/90">
                  Works on a 3G connection at the hospital gate — in English, Nepali
                  or Roman Nepali.
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                <Link
                  href="/request"
                  className="btn min-h-12 bg-white px-5 text-[14px] text-blood transition-transform hover:-translate-y-0.5 hover:bg-red-50 active:translate-y-0"
                >
                  <Plus className="h-4 w-4" /> Post a request
                </Link>
                <Link
                  href="/whatsapp"
                  className="btn min-h-12 border border-white/30 bg-white/10 px-5 text-[14px] text-white transition-colors hover:bg-white/20"
                >
                  <MessageCircle className="h-4 w-4" /> Try the bot
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <SiteFooter />
    </div>
  );
}
