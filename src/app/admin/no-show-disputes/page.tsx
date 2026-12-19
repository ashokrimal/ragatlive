import { getAdminSession } from "@/server/auth/admin";
import { getServerDict } from "@/shared/i18n/server";
import { redirect } from "next/navigation";
import { listNoShowDisputes, resolveNoShowDispute } from "@/server/db";
import { sendWhatsAppText } from "@/features/whatsapp/client";

export const dynamic = "force-dynamic";

export default async function NoShowDisputesPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const t = await getServerDict();
  const disputes = await listNoShowDisputes("PENDING");

  async function resolve(formData: FormData) {
    "use server";
    const id = String(formData.get("id") ?? "");
    const decision = String(formData.get("decision") ?? "");
    if (id && (decision === "RESOLVED" || decision === "REJECTED")) {
      const disputes = await listNoShowDisputes();
      const dispute = disputes.find((d) => d.id === id);
      const ok = await resolveNoShowDispute(
        id,
        decision as "RESOLVED" | "REJECTED",
      );
      if (ok && dispute) {
        const message =
          decision === "RESOLVED"
            ? "Your no-show dispute has been resolved. Thank you."
            : "Your no-show dispute has been reviewed and rejected.";
        await sendWhatsAppText(dispute.phone, message).catch(() => undefined);
      }
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-ink">{t.admin.noShowDisputesTitle}</h1>
      <p className="mt-1 text-sm text-ink-soft">{t.admin.noShowDisputesLead}</p>
      <div className="mt-6 space-y-3">
        {disputes.length === 0 && (
          <p className="text-sm text-ink-soft">No pending disputes.</p>
        )}
        {disputes.map((d) => (
          <div key={d.id} className="card p-4">
            <p className="text-sm font-semibold">{d.phone}</p>
            <p className="text-xs text-ink-soft">{d.createdAt}</p>
            {d.reason && <p className="mt-1 text-sm">{d.reason}</p>}
            <form action={resolve} className="mt-3 flex gap-2">
              <input type="hidden" name="id" value={d.id} />
              <button
                type="submit"
                name="decision"
                value="RESOLVED"
                className="rounded bg-green-600 px-3 py-1 text-xs font-bold text-white"
              >
                Resolve
              </button>
              <button
                type="submit"
                name="decision"
                value="REJECTED"
                className="rounded bg-red-600 px-3 py-1 text-xs font-bold text-white"
              >
                Reject
              </button>
            </form>
          </div>
        ))}
      </div>
    </main>
  );
}