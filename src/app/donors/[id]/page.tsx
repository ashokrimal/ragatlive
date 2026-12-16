import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Droplet,
  MapPin,
  ShieldCheck,
} from "lucide-react";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getDonorById } from "@/server/db";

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

  const donations = donor.donationCount ?? 0;
  const lastDonated = donor.lastDonatedAt
    ? new Date(donor.lastDonatedAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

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
              </div>
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-blood text-xl font-extrabold text-white shadow-sm">
                {donor.bloodGroup}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-line border-t border-line bg-white">
            <div className="px-3 py-4 text-center">
              <p className="text-xl font-extrabold text-ink">{donations}</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                Donations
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
              <Droplet className="mt-0.5 h-4 w-4 shrink-0 text-blood" />
              {donations > 0
                ? `${donor.name.split(" ")[0]} has recorded ${donations} blood donation${donations === 1 ? "" : "s"} through RagatLive.`
                : `${donor.name.split(" ")[0]} is listed as a willing donor. No donation has been recorded yet.`}
            </p>
            {lastDonated && (
              <p className="flex items-center gap-2 text-[13px] text-ink-soft">
                <CalendarDays className="h-4 w-4 text-ink-soft" />
                Most recent donation: {lastDonated}
              </p>
            )}
            <p className="flex items-start gap-2 rounded-xl border border-line bg-paper p-3 text-[12px] leading-relaxed text-ink-soft">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
              Contact details stay private. To ask this donor for help, post a
              request; RagatLive alerts matching donors without revealing anyone's
              number.
            </p>

            {donations > 0 && (
              <Link
                href={`/donors/${donor.id}/certificate`}
                className="btn btn-blood min-h-11 px-4 text-[13px]"
              >
                <Droplet className="h-4 w-4" /> View donation certificate
              </Link>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
