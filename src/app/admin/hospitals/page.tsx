import { redirect } from "next/navigation";
import { listVerifiedHospitals } from "@/server/db";
import { VerifiedHospitalsManager } from "@/components/VerifiedHospitalsManager";
import { getAdminSession } from "@/server/auth/admin";
import { getServerDict } from "@/shared/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getServerDict();
  return { title: t.admin.hospitalsTitle };
}

type PageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function AdminHospitalsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const t = await getServerDict();

  const hospitals = await listVerifiedHospitals();

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink">{t.admin.hospitalsTitle}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {t.admin.hospitalsLead}
      </p>

      <div className="mt-6">
        <VerifiedHospitalsManager initial={hospitals} />
      </div>
    </main>
  );
}
