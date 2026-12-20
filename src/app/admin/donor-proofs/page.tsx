import { getAdminSession } from "@/server/auth/admin";
import { getServerDict } from "@/shared/i18n/server";
import { redirect } from "next/navigation";
import { getDonorById, listDonorProofs } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function DonorProofsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const t = await getServerDict();
  const proofs = await listDonorProofs().catch(() => []);
  const withDonors = await Promise.all(
    proofs.map(async (proof) => ({
      ...proof,
      donor: await getDonorById(proof.donorId).catch(() => null),
    })),
  );

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-ink">{t.admin.proofAdminTitle}</h1>
      <p className="mt-1 text-sm text-ink-soft">{t.admin.proofAdminLead}</p>
      <div className="mt-6 space-y-3">
        {withDonors.length === 0 && (
          <p className="text-sm text-ink-soft">{t.admin.proofAdminEmpty}</p>
        )}
        {withDonors.map((proof) => (
          <div key={proof.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-sm font-semibold">
                {proof.donor?.name ?? proof.donorId}
              </p>
              <p className="text-xs text-ink-soft">
                {proof.fileName} · {Math.ceil(proof.sizeBytes / 1024)} KB ·{" "}
                {proof.uploadedAt}
                {proof.viewedAt ? ` · viewed ${proof.viewedAt}` : ""}
              </p>
            </div>
            <a
              href={`/api/admin/donor-proofs/${proof.donorId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline min-h-10 px-3 text-xs"
            >
              {t.admin.proofAdminView}
            </a>
          </div>
        ))}
      </div>
    </main>
  );
}