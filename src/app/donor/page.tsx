import type { Metadata } from "next";
import {
  ArrowRight,
  BellRing,
  Clock3,
  HeartPulse,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { DonorForm, ManageAlerts } from "@/components/DonorForm";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { isEligibleToDonate } from "@/lib/blood-logic";
import { listDonors } from "@/lib/db";
import { BLOOD_GROUPS } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Become a blood donor",
  description:
    "Register as a voluntary blood donor in Nepal. One WhatsApp alert per matching request, only in your district, with a 90-day donation cooldown.",
};

export default async function DonorPage() {
  const donors = await listDonors();
  const available = donors.filter(
    (d) => d.isAvailable && isEligibleToDonate(d.lastDonatedAt),
  );
  const districts = new Set(donors.map((d) => d.district)).size;
  const byGroup = BLOOD_GROUPS.map((group) => ({
    group,
    count: donors.filter((d) => d.bloodGroup === group).length,
  }));

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
        <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-safe-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-green-700">
              <HeartPulse className="h-3 w-3" /> Donor network
            </p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
              Give blood. Get one quiet ping
              <br className="hidden sm:block" /> when it actually matters.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600">
              Register in under a minute with just a phone number. When a request
              matches your blood group and district — and you&apos;re past the
              90-day cooldown — you&apos;ll get a single WhatsApp message with the
              live link.
            </p>
            <p className="nepali mt-2 text-[13px] text-slate-500">
              रक्तदाता बन्नुहोस् — एउटा सन्देश, एउटा जीवन।
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { icon: Users, value: donors.length, label: "Donors" },
              { icon: BellRing, value: available.length, label: "Available now" },
              { icon: MapPin, value: districts, label: "Districts" },
            ].map((stat) => (
              <div key={stat.label} className="card px-3 py-4 text-center">
                <stat.icon className="mx-auto h-4 w-4 text-slate-400" />
                <p className="tabular mt-2 text-2xl font-extrabold leading-none text-ink">
                  {stat.value}
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_320px]">
          <DonorForm />

          <aside className="space-y-4">
            <div className="card p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                How matching works
              </p>
              <ul className="mt-3 space-y-3 text-[12px] leading-relaxed text-slate-600">
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-blood-soft text-blood">
                    <MapPin className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-ink">Same district only.</strong> A
                    request in Butwal never pings a donor in Kathmandu.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-blood-soft text-blood">
                    <HeartPulse className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-ink">Compatible groups.</strong> O−
                    donors are asked for every group; AB+ donors only for AB+.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-blood-soft text-blood">
                    <Clock3 className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-ink">90-day cooldown.</strong> After
                    donating, alerts pause automatically until you&apos;re eligible.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-safe-soft text-safe">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-ink">Private by default.</strong> Your
                    number is never published on the board.
                  </span>
                </li>
              </ul>
            </div>

            <div className="card p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Donors by blood group
              </p>
              <div className="mt-3 space-y-2">
                {byGroup.map(({ group, count }) => {
                  const max = Math.max(1, ...byGroup.map((b) => b.count));
                  return (
                    <div key={group} className="flex items-center gap-2">
                      <span className="w-8 font-mono text-[11px] font-bold text-slate-600">
                        {group}
                      </span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blood/70"
                          style={{ width: `${(count / max) * 100}%` }}
                        />
                      </div>
                      <span className="tabular w-5 text-right text-[11px] text-slate-500">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <ManageAlerts />
          </aside>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-[13px] font-bold text-ink">
              Prefer WhatsApp? Register with one message.
            </p>
            <p className="mt-0.5 text-[12px] text-slate-500">
              <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                Register donor O+ Butwal
              </span>{" "}
              — the bot handles the rest.
            </p>
          </div>
          <a href="/whatsapp" className="btn btn-outline min-h-10 text-[12px]">
            See the bot <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
