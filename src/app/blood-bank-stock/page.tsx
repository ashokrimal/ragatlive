import type { Metadata } from "next";
import Link from "next/link";
import {
  Building2,
  ExternalLink,
  MapPin,
  Phone,
  Stethoscope,
} from "lucide-react";

import { SEED_BLOOD_BANKS } from "@/data/blood-banks";
import { NearbyBloodBanks } from "@/components/NearbyBloodBanks";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getServerDict } from "@/shared/i18n/server";
import { pageMetadata } from "@/shared/seo";
import { listApprovedBloodBanks } from "@/server/db";

export const dynamic = "force-dynamic";

const MINISTRY_URL = "https://freehealth.mohp.gov.np/blood-bank";
const HAMRO_FORM_URL = "https://hamrolifebank.com/blood";
const HAMRO_HOTLINE_TEL = "tel:+9779801230045";

export const metadata: Metadata = pageMetadata({
  title: "Blood bank stock in Nepal",
  description:
    "Find nearby blood banks in Nepal and check live stock on the Ministry of Health Blood Information Portal. Get the Hamro LifeBank request form and hotline.",
  path: "/blood-bank-stock",
});

export default async function BloodBankStockPage() {
  const [community, t] = await Promise.all([
    listApprovedBloodBanks(),
    getServerDict(),
  ]);
  const banks = [...SEED_BLOOD_BANKS, ...community];
  const s = t.bloodBankStock;

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12"
      >
        <section className="card overflow-hidden">
          <div className="bg-gradient-to-br from-blood-soft via-white to-canvas p-6 sm:p-9">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
              <Stethoscope className="h-3.5 w-3.5" aria-hidden />
              {s.eyebrow}
            </p>
            <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              {s.title}
            </h1>
            <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
              {s.lead}
            </p>
            <p className="mt-3 max-w-2xl rounded-lg border border-line bg-white/70 px-3 py-2 text-[12px] leading-relaxed text-ink-soft">
              <strong className="text-ink">{s.emergencyTitle}:</strong>{" "}
              <a
                href="tel:102"
                className="font-semibold text-blood underline underline-offset-4"
              >
                {s.emergencyCall}
              </a>{" "}
              {s.emergencyAfter}
            </p>
          </div>
        </section>

        <section className="card mt-6 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
                <Building2 className="h-5 w-5 text-blood" aria-hidden />
                {s.ministryTitle}
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                {s.ministryBody}
              </p>
            </div>
            <a
              href={MINISTRY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-blood min-h-11 px-4 text-[13px]"
            >
              {s.ministryCta}
              <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
          </div>
          <p className="mt-3 text-[11px] text-ink-soft">{s.ministryNote}</p>
        </section>

        <section className="mt-6">
          <div className="mb-4">
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-ink">
              <MapPin className="h-5 w-5 text-blood" aria-hidden />
              {s.nearbyTitle}
            </h2>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              {s.nearbyBody}
            </p>
          </div>
          <NearbyBloodBanks banks={banks} />
          <p className="mt-4">
            <Link
              href="/blood-banks"
              className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-blood underline underline-offset-4"
            >
              {s.directoryLink}
            </Link>
          </p>
        </section>

        <section className="card mt-6 p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-ink">{s.hamroTitle}</h2>
          <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            {s.hamroBody}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a
              href={HAMRO_FORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-blood min-h-11 px-4 text-[13px]"
            >
              {s.hamroFormCta}
              <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
            <a
              href={HAMRO_HOTLINE_TEL}
              className="btn btn-outline min-h-11 px-4 text-[13px]"
            >
              <Phone className="h-4 w-4" aria-hidden />
              {s.hamroHotlineLabel}: {s.hamroHotline}
            </a>
          </div>
          <p className="mt-3 text-[11px] text-ink-soft">{s.hamroNote}</p>
        </section>

        <p className="mt-4 text-center text-[11px] text-ink-soft">
          {s.sourceNote}
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
