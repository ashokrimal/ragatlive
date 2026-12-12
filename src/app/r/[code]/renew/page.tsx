import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RenewRequestForm } from "@/components/RenewRequestForm";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getRequestByCode } from "@/server/db";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ token?: string }>;
};

export const metadata: Metadata = {
  title: "Renew a blood request",
  robots: { index: false, follow: false },
};

export default async function RenewPage({ params, searchParams }: PageProps) {
  const { code } = await params;
  const { token } = await searchParams;
  const request = await getRequestByCode(code);
  if (!request) notFound();

  const active = request.status === "ACTIVE";
  const hasToken = Boolean(token?.trim());

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main className="mx-auto max-w-lg px-4 py-12 sm:py-16">
        <p className="text-[11px] font-bold uppercase tracking-widest text-blood">
          Request {request.shortCode}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink">
          {active ? "Keep this request live" : "This request is closed"}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          {request.bloodGroup} blood at {request.hospitalName}, {request.district}.
        </p>

        <div className="mt-6 rounded-xl border border-line bg-white p-5">
          {!active ? (
            <>
              <p className="text-sm text-ink">
                This request is already {request.status.toLowerCase()}. There is nothing left to
                renew.
              </p>
              <Link
                href="/"
                className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-line-strong px-4 text-sm font-bold text-ink hover:border-blood hover:text-blood"
              >
                See live requests
              </Link>
            </>
          ) : !hasToken ? (
            <p className="text-sm text-ink">
              This renew link is incomplete. Open the link from the WhatsApp message again.
            </p>
          ) : (
            <>
              <p className="text-sm leading-relaxed text-ink-soft">
                Renewing adds 24 hours to the same live request. The link and the contact
                number do not change. This link works once.
              </p>
              <div className="mt-4">
                <RenewRequestForm code={request.shortCode} token={token ?? ""} />
              </div>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
