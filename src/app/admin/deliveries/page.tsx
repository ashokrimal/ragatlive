import { redirect } from "next/navigation";

import { getAdminSession } from "@/server/auth/admin";
import { listDonorAlerts } from "@/server/db";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{
    channel?: string;
    status?: string;
    from?: string;
    to?: string;
  }>;
};

export default async function AdminDeliveriesPage({ searchParams }: PageProps) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const { channel: channelParam, status: statusParam, from, to } =
    await searchParams;
  const channel =
    channelParam === "WHATSAPP" ||
    channelParam === "TELEGRAM" ||
    channelParam === "DISCORD" ||
    channelParam === "SMS" ||
    channelParam === "VOICE"
      ? channelParam
      : "ALL";
  const status =
    statusParam === "SENT" ||
    statusParam === "FAILED" ||
    statusParam === "PENDING"
      ? statusParam
      : "ALL";

  const deliveries = await listDonorAlerts(100, {
    channel,
    status,
    from,
    to,
  });

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink">Donor alert deliveries</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Every donor alert, retry, and final delivery by channel.
      </p>

      <form method="get" className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-paper p-3.5">
        <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider text-ink-soft">
          Channel
          <select name="channel" defaultValue={channel} className="field h-10 bg-white text-[13px]">
            <option value="ALL">All channels</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="TELEGRAM">Telegram</option>
            <option value="DISCORD">Discord</option>
            <option value="SMS">SMS</option>
            <option value="VOICE">Voice</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider text-ink-soft">
          Status
          <select name="status" defaultValue={status} className="field h-10 bg-white text-[13px]">
            <option value="ALL">All statuses</option>
            <option value="SENT">Sent</option>
            <option value="FAILED">Failed</option>
            <option value="PENDING">Pending</option>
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

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase text-ink-soft">
              <th className="py-2 pr-3">Request</th>
              <th className="py-2 pr-3">Channel</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Delivery</th>
              <th className="py-2 pr-3">Retries</th>
              <th className="py-2 pr-3">Error</th>
              <th className="py-2 pr-3">When</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.length === 0 && (
              <tr>
                <td colSpan={7} className="py-6 text-center text-ink-soft">
                  No donor alerts found.
                </td>
              </tr>
            )}
            {deliveries.map((row, index) => (
              <tr key={`${row.requestId}-${row.channel}-${row.createdAt}-${index}`} className="border-b border-line">
                <td className="py-2 pr-3 font-mono text-ink">
                  {row.shortCode ?? row.requestId.slice(0, 8)}
                </td>
                <td className="py-2 pr-3 text-ink">{row.channel}</td>
                <td className="py-2 pr-3 text-ink">{row.status ?? "—"}</td>
                <td className="py-2 pr-3 text-ink">{row.deliveryStatus ?? "—"}</td>
                <td className="py-2 pr-3 text-ink">{row.retryCount}</td>
                <td className="py-2 pr-3 text-blood">
                  {row.deliveryError ?? row.error ?? row.lastRetryError ?? "—"}
                </td>
                <td className="py-2 pr-3 text-ink-soft">{row.createdAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}