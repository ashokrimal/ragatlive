import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RequestForm } from "@/components/RequestForm";
import { RequestHero } from "@/components/RequestHero";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = pageMetadata({
  title: "Post a blood request",
  description:
    "Post an emergency blood request in 30 seconds. No account, no app — a live shareable status link is created instantly.",
  path: "/request",
});

export default async function RequestPage({
  searchParams,
}: {
  searchParams: Promise<{ district?: string }>;
}) {
  const { district } = await searchParams;
  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-ink-soft transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> Back to the live board
        </Link>

        <RequestHero />

        <div className="mt-7">
          <RequestForm initialDistrict={district} />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
