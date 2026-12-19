import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { CertificatePreview } from "@/components/CertificatePreview";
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
    title: "Donation certificate",
    description:
      "Preview and download a RagatLive certificate of blood donation. The donor confirms the registered phone number first.",
    path: `/donors/${id}/certificate`,
  });
}

type Props = { params: Promise<{ id: string }> };

export default async function CertificatePage({ params }: Props) {
  const { id } = await params;
  const donor = await getDonorById(id);
  if (!donor || !donor.publicListed) notFound();
  if (
    (donor.donationCount ?? 0) + (donor.fulfillmentCount ?? 0) < 1 &&
    !donor.lastDonatedAt
  )
    notFound();

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <Link
          href={`/donors/${donor.id}`}
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to the profile
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink">
          Certificate of blood donation
        </h1>
        <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-ink-soft">
          {donor.name} · {donor.bloodGroup} · {donor.city}, {donor.district}
        </p>
        <div className="mt-5">
          <CertificatePreview donorId={donor.id} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
