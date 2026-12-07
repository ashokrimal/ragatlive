import { notFound } from "next/navigation";
import { getAlertDeliverySummary, listFailedDonorAlerts } from "@/lib/db";
import { alertConfig } from "@/lib/alerts";

export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<{ token?: string }> };

export default async function AdminAlertsPage({ searchParams }: PageProps) {
  const { token } = await searchParams;
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret || token !== secret) notFound();

  const config = alertConfig();
  const summary = await getAlertDeliverySummary().catch(() => null);
  const failed = await listFailedDonorAlerts(100);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink">Failed donor alerts</h1>
      <p className="mt-1 text-sm text-slate-600">
        Template: {config.template ?? "not configured"} · Language:{" "}
        {config.language} · Configured: {config.configured ? "yes" : "no"}
      </p>

      {summary && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card p-3">
            <p className="text-xs text-slate-500">Tracked</p>
            <p className="text-xl font-bold">{summary.tracked}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-slate-500">Delivered</p>
            <p className="text-xl font-bold">{summary.delivered}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-slate-500">Read</p>
            <p className="text-xl font-bold">{summary.read}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-slate-500">Failed</p>
            <p className="text-xl font-bold">{summary.failed}</p>
          </div>
        </div>
      )}

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs uppercase text-slate-500">
              <th className="py-2 pr-3">Request</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Error</th>
              <th className="py-2 pr-3">Delivery</th>
              <th className="py-2 pr-3">When</th>
            </tr>
          </thead>
          <tbody>
            {failed.length === 0 && (
              <tr>
                <td colSpan={5} className="py-4 text-slate-500">
                  No failed alerts.
                </td>
              </tr>
            )}
            {failed.map((row) => (
              <tr key={row.requestId + row.createdAt} className="border-b">
                <td className="py-2 pr-3 font-mono">
                  {row.shortCode ?? row.requestId.slice(0, 8)}
                </td>
                <td className="py-2 pr-3">{row.requestStatus ?? "—"}</td>
                <td className="py-2 pr-3 text-red-600">
                  {row.deliveryError ?? row.error ?? "—"}
                </td>
                <td className="py-2 pr-3">{row.deliveryStatus ?? "—"}</td>
                <td className="py-2 pr-3 text-slate-500">{row.createdAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}