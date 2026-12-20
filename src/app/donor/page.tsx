import { pageMetadata } from "@/shared/seo";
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
import { alertConfig } from "@/server/alerts";
import { emailAlertConfig, emailDeliveryMode } from "@/server/email/client";
import { isSmsConfigured } from "@/server/sms";
import { isVoiceConfigured } from "@/server/voice";
import { DeviceClaim } from "@/components/DeviceClaim";
import { DonorForm, ManageAlerts } from "@/components/DonorForm";
import { DonorProofUpload } from "@/components/DonorProofUpload";
import { DonorHero } from "@/components/DonorHero";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { WebAlerts } from "@/components/WebAlerts";
import { isReadyDonor } from "@/shared/blood-logic";
import { listDonors } from "@/server/db";
import { BLOOD_GROUPS } from "@/shared/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Become a blood donor",
  description:
    "Register as a voluntary blood donor in Nepal. Choose WhatsApp or opt-in email alerts for high-urgency requests, stay private, and keep the 90-day cooldown.",
  path: "/donor",
});

export default async function DonorPage({
  searchParams,
}: {
  searchParams: Promise<{ district?: string }>;
}) {
  const { district: initialDistrict } = await searchParams;
  const alerts = alertConfig();
  const emailAlerts = emailAlertConfig();
  const anyAlertsConfigured = alerts.configured || emailAlerts.configured;
  const donors = await listDonors();
  const available = donors.filter((d) => isReadyDonor(d));
  const districts = new Set(donors.map((d) => d.district)).size;
  const byGroup = BLOOD_GROUPS.map((group) => ({
    group,
    count: donors.filter((d) => d.bloodGroup === group).length,
  }));

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
        <DonorHero
          donorsCount={donors.length}
          availableCount={available.length}
          districtsCount={districts}
        />

        <div className="mt-8 grid gap-5 [&>*]:min-w-0 lg:grid-cols-[1fr_320px]">
          <DonorForm
            emailDelivery={emailDeliveryMode()}
            smsConfigured={isSmsConfigured()}
            voiceConfigured={isVoiceConfigured()}
            initialDistrict={initialDistrict}
          />

          <aside className="space-y-4">
            <div className="card border-blood/20 bg-blood-soft/40 p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
                New: donor directory
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
                You can now appear in the public donor directory and the
                country, province, district and city leaderboards. Your phone
                number and email always stay private.
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
                Tick the directory option when you register, or send{" "}
                <strong className="text-ink">PUBLIC ON</strong> to the bot if you
                already registered.
              </p>
              <a href="/donors" className="mt-3 inline-flex min-h-11 items-center text-[12px] font-bold text-blood underline underline-offset-4">
                See the donor directory
              </a>
            </div>

            <div className="card p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                How matching works
              </p>
              <ul className="mt-3 space-y-3 text-[12px] leading-relaxed text-ink-soft">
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
                    {anyAlertsConfigured
                      ? "Get notified on WhatsApp or opt into email alerts for Critical & Urgent requests in your district — never a repeat for the same request."
                      : "Opt into email alerts for Critical & Urgent requests or WhatsApp notifications. Outbound alerts activate automatically when configured; the live board stays real-time."}
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-safe-soft text-safe">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-ink">Private by default.</strong> Your
                    number and email are never published on the board.
                  </span>
                </li>
              </ul>
            </div>

            <div className="card p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                Donors by blood group
              </p>
              <div className="mt-3 space-y-2">
                {byGroup.map(({ group, count }) => {
                  const max = Math.max(1, ...byGroup.map((b) => b.count));
                  return (
                    <div key={group} className="flex items-center gap-2">
                      <span className="w-8 font-mono text-[11px] font-bold text-ink">
                        {group}
                      </span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper">
                        <div
                          className="h-full rounded-full bg-blood/80"
                          style={{ width: `${(count / max) * 100}%` }}
                        />
                      </div>
                      <span className="tabular w-5 text-right text-[11px] text-ink-soft">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <ManageAlerts />
            <DonorProofUpload />
          </aside>
        </div>

        <div className="mt-8">
          <DeviceClaim />
        </div>

        <div className="mt-8">
          <WebAlerts />
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-white p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-[13px] font-bold text-ink">
              No account, no app, nothing to install.
            </p>
            <p className="mt-0.5 text-[12px] text-ink-soft">
              Name, blood group, district and a phone number — and you can pause
              matching at any time.
            </p>
          </div>
          <Link href="/" className="btn btn-outline min-h-11 text-[12px]">
            See live requests <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
