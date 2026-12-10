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
  searchParams: Promise<{
    token?: string;
    error?: string;
    channel?: string;
    from?: string;
    to?: string;
    state?: string;
  }>;
};

export default async function AdminAlertsPage({ searchParams }: PageProps) {
  const {
    token,
    error: initialError,
    channel: channelParam,
    from,
    to,
    state,
  } = await searchParams;
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret || token !== secret) notFound();

  const channel =
    channelParam === "WHATSAPP" ||
    channelParam === "TELEGRAM" ||
    channelParam === "DISCORD"
      ? channelParam
      : "ALL";
  const alertState =
    state === "failed" || state === "retryable" ? state : "all";

  const config = alertConfig();
  const summary = await getAlertDeliverySummary().catch(() => null);
  const failed = await listFailedDonorAlerts(100, {
    channel,
    from,
    to,
    state: alertState,
  });

  const items: AdminFailedAlertItem[] = failed.map((row) => ({
    requestId: row.requestId,
    shortCode: row.shortCode,
    requestStatus: row.requestStatus,
    channel: row.channel,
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

      <form method="get" className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-paper p-3.5">
        <input type="hidden" name="token" value={token ?? ""} />
        <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider text-ink-soft">
          Channel
          <select name="channel" defaultValue={channel} className="field h-10 bg-white text-[13px]">
            <option value="ALL">All channels</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="TELEGRAM">Telegram</option>
            <option value="DISCORD">Discord</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider text-ink-soft">
          State
          <select name="state" defaultValue={alertState} className="field h-10 bg-white text-[13px]">
            <option value="all">All failed</option>
            <option value="failed">Failed</option>
            <option value="retryable">Retryable</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider text-ink-soft">
          From
          <input type="date" name="from" defaultValue={from ?? ""} className="field h-10 bg-white text-[13px]" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider text-ink-soft">
          To
          <input type="date" name="to" defaultValue={to ?? ""} className="field h-10 bg-white text-[13px]" />
        </label>
        <button type="submit" className="btn btn-outline min-h-10 px-3 text-[13px]">
          Apply filters
        </button>
      </form>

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