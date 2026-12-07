import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Clock3,
  HeartPulse,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { alertConfig } from "@/lib/alerts";
import { DonorForm, ManageAlerts } from "@/components/DonorForm";
import { DonorHero } from "@/components/DonorHero";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { isEligibleToDonate } from "@/lib/blood-logic";
import { listDonors } from "@/lib/db";
import { BLOOD_GROUPS } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Become a blood donor",
  description:
    "Register as a voluntary blood donor in Nepal. Your number stays private, matching uses your blood group and district, and a 90-day cooldown keeps the list accurate.",
};

export default async function DonorPage() {
  const alerts = alertConfig();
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
        <DonorHero
          donorsCount={donors.length}
          availableCount={available.length}
          districtsCount={districts}
        />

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
                    request in Butwal never matches a donor in Kathmandu.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-blood-soft text-blood">
                    <HeartPulse className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-ink">Compatible groups.</strong> O−
                    donors can help every group; AB+ donors only AB+.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-blood-soft text-blood">
                    <Clock3 className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-ink">90-day cooldown.</strong> Anyone
                    who donated in the last 90 days is held out of matching.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-blood-soft text-blood">
                    <BellRing className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-ink">At most one alert per request.</strong>{" "}
                    {alerts.configured
                      ? "When a matching request is posted in your district you get one WhatsApp message with its live link — never a repeat for the same request."
                      : "Donor alerts are not enabled on this deployment yet; the live board is the source of truth."}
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
              No account, no app, nothing to install.
            </p>
            <p className="mt-0.5 text-[12px] text-slate-500">
              Name, blood group, district and a phone number — and you can pause
              matching at any time.
            </p>
          </div>
          <Link href="/" className="btn btn-outline min-h-10 text-[12px]">
            See live requests <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
