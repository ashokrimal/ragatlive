import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { UnsubscribeClient } from "@/components/UnsubscribeClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Email alert preferences",
  description:
    "Opt out of RagatLive high-urgency donor email notifications.",
  path: "/donor/unsubscribe",
});

export default async function DonorUnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <UnsubscribeClient token={typeof token === "string" ? token : ""} />
      </main>
      <SiteFooter />
    </div>
  );
}
