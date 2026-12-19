import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { PrivacyCenter } from "@/components/PrivacyCenter";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Privacy center",
  description:
    "View and change your donor alert channel, quiet hours, data use and deletion.",
  path: "/donor/privacy",
});

export default function DonorPrivacyPage() {
  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-9 sm:px-6 sm:py-12">
        <PrivacyCenter />
      </main>
      <SiteFooter />
    </div>
  );
}
