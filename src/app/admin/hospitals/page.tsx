import { redirect } from "next/navigation";
import { listVerifiedHospitals } from "@/server/db";
import { VerifiedHospitalsManager } from "@/components/VerifiedHospitalsManager";
import { getAdminSession } from "@/server/auth/admin";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function AdminHospitalsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const hospitals = await listVerifiedHospitals();

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink">Verified hospitals</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Hospitals on this list get a verification badge on their blood requests
        and are ranked first on the live board.
      </p>

      <div className="mt-6">
        <VerifiedHospitalsManager initial={hospitals} />
      </div>
    </main>
  );
}
