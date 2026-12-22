import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";
import Link from "next/link";

import { SEED_BLOOD_BANKS } from "@/data/blood-banks";
import { getServerDict } from "@/shared/i18n/server";
import { BloodBankDirectory } from "@/components/BloodBankDirectory";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { listApprovedBloodBanks } from "@/server/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Blood banks in Nepal with phone numbers",
  description:
    "Find blood banks and hospital blood units across Nepal. Search by district, or use Near me to sort by distance, and call the bank directly. Community numbers are checked by a volunteer first.",
  path: "/blood-banks",
});

export default async function BloodBanksPage() {
  const [community, t] = await Promise.all([
    listApprovedBloodBanks(),
    getServerDict(),
  ]);
  const banks = [...SEED_BLOOD_BANKS, ...community];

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
              Blood bank directory
            </p>
            <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Call the blood bank near you.
            </h1>
            <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
              Real numbers for Nepal Red Cross centres and hospital blood
              banks. Search by name or district, or share your location to see
              the nearest first. Numbers change, so call before you travel.
            </p>
            <p className="mt-3 max-w-2xl text-[12px] leading-relaxed text-ink-soft">
              Most banks do not publish opening hours: call to confirm before
              you travel. Seed bank numbers were checked in December 2026.
            </p>
            <p className="mt-3 max-w-2xl rounded-lg border border-line bg-white/70 px-3 py-2 text-[12px] leading-relaxed text-ink-soft">
              <strong className="text-ink">Emergency:</strong>{" "}
              <a
                href="tel:102"
                className="font-semibold text-blood underline underline-offset-4"
                aria-label="Call 102"
              >
                Call 102
              </a>{" "}
                              for an ambulance, or go to the nearest hospital. This page does
                not check blood stock. Call the bank to ask what is available.
              </p>
              <p className="mt-3">
                <Link
                  href="/blood-bank-stock"
                  className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-blood underline underline-offset-4"
                >
                  {t.nav.bloodBankStock}
                </Link>
              </p>
            </div>
        </section>

        <div className="mt-6">
          <BloodBankDirectory banks={banks} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
