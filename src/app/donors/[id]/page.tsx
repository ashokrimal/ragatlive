import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, MapPin, ShieldCheck } from "lucide-react";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { donorHasProof, getDonorById } from "@/server/db";
import { getServerDict } from "@/shared/i18n/server";
import { ReliabilityBadge } from "@/components/ReliabilityBadge";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return pageMetadata({
    title: "Donor profile",
    description:
      "A public RagatLive donor profile: blood group, district, city and recorded donations. Contact details are never shown.",
    path: `/donors/${id}`,
  });
}

type Props = { params: Promise<{ id: string }> };

export default async function DonorProfilePage({ params }: Props) {
  const { id } = await params;
  const donor = await getDonorById(id);
  if (
    !donor ||
    !donor.publicListed ||
    (!donor.phoneVerified && !donor.emailVerified)
  ) {
    notFound();
  }
  const t = await getServerDict();
  const hasProof = await donorHasProof(donor.id).catch(() => false);

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <Link
          href="/donors"
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to the directory
        </Link>

        <section className="card mt-4 overflow-hidden">
          <div className="bg-gradient-to-br from-blood-soft via-white to-canvas p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-safe">
                  <BadgeCheck className="h-3.5 w-3.5" /> Public donor
                </p>
                <h1 className="mt-3 break-words text-3xl font-extrabold tracking-tight text-ink">
                  {donor.name}
                </h1>
                <p className="mt-2 flex items-center gap-1.5 text-[13px] text-ink-soft">
                  <MapPin className="h-3.5 w-3.5" />
                  {donor.city}, {donor.district}
                </p>
                {(donor.phoneVerified || donor.emailVerified) && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-safe/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-safe">
                    <BadgeCheck className="h-3.5 w-3.5" /> Verified donor
                  </p>
                )}
                {hasProof && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-safe">
                    <ShieldCheck className="h-3.5 w-3.5" /> {t.requestStatus.proofOnFile}
                  </p>
                )}
                <ReliabilityBadge donor={donor} />
              </div>
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-blood text-xl font-extrabold text-white shadow-sm">
                {donor.bloodGroup}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-line border-t border-line bg-white">
            <div className="px-3 py-4 text-center">
              <p className="text-xl font-extrabold text-ink">{donor.district}</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                District
              </p>
            </div>
            <div className="px-3 py-4 text-center">
              <p className="text-xl font-extrabold text-ink">{donor.bloodGroup}</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                Blood group
              </p>
            </div>
            <div className="px-3 py-4 text-center">
              <p className="text-xl font-extrabold text-safe">
                {donor.isAvailable ? "Yes" : "Paused"}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                Available
              </p>
            </div>
          </div>

          <div className="space-y-4 p-6">
            <p className="flex items-start gap-2 text-[13px] leading-relaxed text-ink-soft">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
              {donor.name.split(" ")[0]} is listed as a willing donor. To ask this
              donor for help, post a request; RagatLive alerts matching donors
              without revealing anyone&apos;s number.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
