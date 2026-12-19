import { getAdminSession } from "@/server/auth/admin";
import { getServerDict } from "@/shared/i18n/server";
import { redirect } from "next/navigation";
import { donorReliabilityTier } from "@/shared/donor-reputation";
import { listDonors } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function AdminReputationPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const t = await getServerDict();
  const donors = await listDonors();
  const counts = { new: 0, reliable: 0, watch: 0 };
  for (const donor of donors) {
    const tier = donorReliabilityTier(donor);
    counts[tier] += 1;
  }
  const total = donors.length || 1;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-ink">{t.admin.reputationTitle}</h1>
      <div className="mt-6 grid grid-cols-3 gap-4">
        <div className="card p-4">
          <p className="text-xs text-ink-soft">{t.donorForm.reliabilityBadgeNew}</p>
          <p className="mt-1 text-2xl font-bold">{counts.new}</p>
          <p className="text-[11px] text-ink-soft">
            {Math.round((counts.new / total) * 100)}%
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-ink-soft">{t.donorForm.reliabilityBadgeReliable}</p>
          <p className="mt-1 text-2xl font-bold">{counts.reliable}</p>
          <p className="text-[11px] text-ink-soft">
            {Math.round((counts.reliable / total) * 100)}%
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-ink-soft">{t.donorForm.reliabilityBadgeWatch}</p>
          <p className="mt-1 text-2xl font-bold">{counts.watch}</p>
          <p className="text-[11px] text-ink-soft">
            {Math.round((counts.watch / total) * 100)}%
          </p>
        </div>
      </div>
    </main>
  );
}