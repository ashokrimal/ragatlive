import type { Metadata } from "next";
import { pageMetadata } from "@/shared/seo";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { RequestDataCenter } from "@/components/RequestDataCenter";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Request data center",
  description: "Download or delete your blood request data.",
  path: "/request/data",
});

export default function RequestDataPage() {
  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-9 sm:px-6 sm:py-12">
        <RequestDataCenter />
      </main>
      <SiteFooter />
    </div>
  );
}
