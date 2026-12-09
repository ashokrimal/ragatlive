import { notFound } from "next/navigation";
import { listVerifiedHospitals } from "@/server/db";
import { VerifiedHospitalsManager } from "@/components/VerifiedHospitalsManager";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function AdminHospitalsPage({ searchParams }: PageProps) {
  const { token } = await searchParams;
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret || token !== secret) notFound();

  const hospitals = await listVerifiedHospitals();

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink">Verified hospitals</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Hospitals on this list get a verification badge on their blood requests
        and are ranked first on the live board.
      </p>

      <div className="mt-6">
        <VerifiedHospitalsManager token={secret} initial={hospitals} />
      </div>
    </main>
  );
}
