import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RequestStatusView } from "@/components/RequestStatusView";
import { RequestVerificationWait } from "@/components/RequestVerificationWait";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getRequestByCode } from "@/lib/db";
import { toPublicRequest } from "@/lib/serialize";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ new?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  const request = await getRequestByCode(code);
  if (!request) return { title: "Request not found" };
  if (!request.isVerified) {
    return {
      title: "Verify your RagatLive request",
      description: "Complete WhatsApp verification to publish your blood request.",
      robots: { index: false, follow: false },
    };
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
    openGraph: { title, description, url: `/r/${request.shortCode}`, type: "website", siteName: "RagatLive" },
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

  if (!request.isVerified && request.status !== "ACTIVE") {
    return (
      <div className="min-h-screen bg-paper">
        <SiteHeader />
        <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
          <div className="card p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Request not published</p>
            <h1 className="mt-3 text-2xl font-extrabold text-ink">Verification window closed</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Request {request.shortCode} expired or was closed before WhatsApp verification. It was never published to the live board. Please create a new request if blood is still needed.
            </p>
            <a href="/request" className="btn btn-blood mt-6 min-h-12 w-full">Post a new request</a>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (!request.isVerified) {
    const botNumber = (process.env.WHATSAPP_BOT_NUMBER ?? "").replace(/[^\d]/g, "");
    const message = encodeURIComponent(`Confirm #${request.shortCode}`);
    const confirmUrl = botNumber
      ? `https://wa.me/${botNumber}?text=${message}`
      : `https://wa.me/?text=${message}`;

    return (
      <div className="min-h-screen bg-paper">
        <SiteHeader />
        <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
          <div className="card p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Verification required</p>
            <h1 className="mt-3 text-2xl font-extrabold text-ink">One last step to publish your request</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Your request <strong>{request.shortCode}</strong> is saved privately. Open WhatsApp using the same number you entered as the family contact and send the pre-filled confirmation message. It will appear on the live board after verification.
            </p>
            <div className="mt-5 rounded-xl bg-paper p-4 text-sm">
              <p><strong>{request.bloodGroup}</strong> · {request.unitsNeeded} unit(s)</p>
              <p className="mt-1">{request.hospitalName}, {request.city}, {request.district}</p>
              <p className="mt-2 text-xs text-slate-500">Request code: {request.shortCode}</p>
            </div>
            <a href={confirmUrl} target="_blank" rel="noopener noreferrer" className="btn btn-blood mt-6 min-h-12 w-full">
              Confirm with WhatsApp
            </a>
            <p className="mt-3 text-xs text-slate-500">
              If WhatsApp opens another number, switch to the phone number you provided on the request form.
            </p>
            <RequestVerificationWait code={request.shortCode} />
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <RequestStatusView initialRequest={toPublicRequest(request)} justCreated={isNew === "1"} whatsappBotNumber={process.env.WHATSAPP_BOT_NUMBER ?? ""} />
      <SiteFooter />
    </div>
  );
}
