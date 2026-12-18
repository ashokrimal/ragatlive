import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";

import { DonorDirectoryView } from "@/components/DonorDirectoryView";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { buildDonorDirectory } from "@/features/donors/directory";
import { listDonors } from "@/server/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Donor directory",
  description:
    "Voluntary blood donors who chose to be listed. Phone numbers are never shown.",
  path: "/donors",
});

export default async function DonorsPage() {
  const directory = buildDonorDirectory(await listDonors());
  const { totals, donors } = directory;

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12"
      >
        <DonorDirectoryView donors={donors} totals={totals} />
      </main>
      <SiteFooter />
    </div>
  );
}
