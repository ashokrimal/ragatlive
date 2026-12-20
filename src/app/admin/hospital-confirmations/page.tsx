import { redirect } from "next/navigation";
import { getAdminSession } from "@/server/auth/admin";
import { getServerDict } from "@/shared/i18n/server";
import { HospitalConfirmationManager } from "@/components/HospitalConfirmationManager";

export const dynamic = "force-dynamic";

export default async function AdminHospitalConfirmationsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const t = await getServerDict();

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink">
        {t.admin.hospitalConfirmationsTitle}
      </h1>
      <p className="mt-1 text-sm text-ink-soft">
        {t.admin.hospitalConfirmationsLead}
      </p>

      <div className="mt-6">
        <HospitalConfirmationManager />
      </div>
    </main>
  );
}