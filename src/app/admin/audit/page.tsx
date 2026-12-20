import { getAdminSession } from "@/server/auth/admin";
import { getServerDict } from "@/shared/i18n/server";
import { redirect } from "next/navigation";
import { listAdminAudit } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const t = await getServerDict();
  const entries = await listAdminAudit(200).catch(() => []);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold text-ink">{t.admin.auditTitle}</h1>
      <p className="mt-1 text-sm text-ink-soft">{t.admin.auditLead}</p>
      <div className="mt-6 space-y-2">
        {entries.length === 0 && (
          <p className="text-sm text-ink-soft">{t.admin.auditEmpty}</p>
        )}
        {entries.map((entry) => (
          <div key={entry.id} className="card p-4 text-sm">
            <p className="font-semibold">{entry.action}</p>
            <p className="mt-1 text-xs text-ink-soft">
              {entry.actor} · {entry.at}
              {entry.target ? ` · ${entry.target}` : ""}
            </p>
            {entry.metadata && (
              <pre className="mt-2 overflow-x-auto rounded bg-paper p-2 text-xs text-ink-soft">
                {JSON.stringify(entry.metadata, null, 2)}
              </pre>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}