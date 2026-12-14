import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RequestStatusView } from "@/components/RequestStatusView";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { countDonorOffers, countDonorResponses, getRequestByCode } from "@/server/db";
import { whatsappBot } from "@/server/bot-links";
import { toPublicRequest } from "@/shared/serialize";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ new?: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { code } = await params;
  const request = await getRequestByCode(code);
  if (!request) {
    return { title: "Request not found" };
  }

  const active = request.status === "ACTIVE";
  const title = active
    ? `${request.urgency === "CRITICAL" ? "URGENT: " : ""}${request.bloodGroup} blood needed at ${request.hospitalName}, ${request.city}`
    : `[${request.status}] ${request.bloodGroup} blood request in ${request.city} is ${request.status === "FULFILLED" ? "complete" : request.status.toLowerCase()}`;

  const description = active
    ? `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""} of ${request.bloodGroup} needed at ${request.hospitalName}, ${request.city} (${request.district}). Live status, updated in real time.`
    : `This ${request.bloodGroup} blood request in ${request.city} is ${request.status.toLowerCase()}. Contact details are hidden. See live status on RagatLive.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/r/${request.shortCode}`,
      type: "website",
      siteName: "RagatLive",
    },
    twitter: { card: "summary", title, description },
    alternates: { canonical: `/r/${request.shortCode}` },
    robots: active ? undefined : { index: false },
  };
}

export default async function RequestPage({ params, searchParams }: PageProps) {
  const { code } = await params;
  const { new: isNew } = await searchParams;
  const request = await getRequestByCode(code);
  if (!request) notFound();
  const responded = (
    (await countDonorResponses(request.id).catch(() => 0)) +
    (await countDonorOffers(request.id).catch(() => 0))
  );
  const whatsapp = whatsappBot();

  return (
    <div className="min-h-screen bg-paper hinge-aware">
      <SiteHeader />
      {request.status === "ACTIVE" && (
        <p className="mx-auto mt-4 max-w-4xl px-4 text-[12px] text-ink-soft sm:px-6">
          Donor? Verify your number at{" "}
          <Link href="/donor" className="font-semibold text-ink underline">
            /donor
          </Link>{" "}
          first. The offer button below then works on this device.
        </p>
      )}
      <RequestStatusView
        initialRequest={toPublicRequest(request, responded)}
        justCreated={isNew === "1"}
        whatsappHref={whatsapp?.href}
        contactPhoneFull={request.contactPhone}
      />
      <SiteFooter />
    </div>
  );
}
