import { notFound } from "next/navigation";
import { AdminAlertsTable } from "@/components/AdminAlertsTable";
import { alertConfig } from "@/server/alerts";
import {
  normalizeAlertError,
  type AdminFailedAlertItem,
} from "@/server/admin-alerts-filter";
import { getAlertDeliverySummary, listFailedDonorAlerts } from "@/server/db";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ token?: string; error?: string }>;
};

export default async function AdminAlertsPage({ searchParams }: PageProps) {
  const { token, error: initialError } = await searchParams;
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret || token !== secret) notFound();

  const config = alertConfig();
  const summary = await getAlertDeliverySummary().catch(() => null);
  const failed = await listFailedDonorAlerts(100);

  const items: AdminFailedAlertItem[] = failed.map((row) => ({
    requestId: row.requestId,
    shortCode: row.shortCode,
    requestStatus: row.requestStatus,
    errorMessage: normalizeAlertError(row.deliveryError, row.error),
    deliveryStatus: row.deliveryStatus,
    createdAt: row.createdAt,
  }));

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink">Failed donor alerts</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Template: {config.template ?? "not configured"} · Language:{" "}
        {config.language} · Configured: {config.configured ? "yes" : "no"}
      </p>

      {summary && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card p-3">
            <p className="text-xs text-ink-soft">Tracked</p>
            <p className="text-xl font-bold text-ink">{summary.tracked}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-ink-soft">Delivered</p>
            <p className="text-xl font-bold text-safe">{summary.delivered}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-ink-soft">Read</p>
            <p className="text-xl font-bold text-ink">{summary.read}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-ink-soft">Failed</p>
            <p className="text-xl font-bold text-blood">{summary.failed}</p>
          </div>
        </div>
      )}

      <AdminAlertsTable
        alerts={items}
        initialErrorFilter={
          typeof initialError === "string" && initialError.trim()
            ? initialError.trim()
            : "ALL"
        }
      />
    </main>
  );
}