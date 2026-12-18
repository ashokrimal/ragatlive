import { redirect } from "next/navigation";

import { getAdminSession } from "@/server/auth/admin";
import { CRON_JOBS, cronRunStaleness } from "@/server/cron-runs";
import { listFailedDonorAlerts, listLatestCronRuns } from "@/server/db";
import { retryFailedAlertsAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminOpsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const [runs, failed] = await Promise.all([
    listLatestCronRuns().catch(() => []),
    listFailedDonorAlerts(10).catch(() => []),
  ]);
  const byJob = new Map(runs.map((run) => [run.job, run]));
  const now = Date.now();
  const rows = CRON_JOBS.map((config) => {
    const run = byJob.get(config.job);
    const state = cronRunStaleness(
      config.job,
      run?.ranAt ?? null,
      now,
    );
    return { config, run, ...state };
  });

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink">
        Operator health check
      </h1>
      <p className="mt-1 text-sm text-ink-soft">
        Last cron runs, stale jobs, and recent failed donor alerts.
      </p>

      <section className="mt-6">
        <h2 className="text-lg font-bold text-ink">Cron jobs</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase text-ink-soft">
                <th className="py-2 pr-3">Job</th>
                <th className="py-2 pr-3">Schedule</th>
                <th className="py-2 pr-3">Last run</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Age</th>
                <th className="py-2 pr-3">Health</th>
                <th className="py-2 pr-3">Summary</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ config, run, stale, ageMinutes }) => (
                <tr key={config.job} className="border-b border-line align-top">
                  <td className="py-2 pr-3 font-mono text-ink">{config.job}</td>
                  <td className="py-2 pr-3 text-ink-soft">{config.schedule}</td>
                  <td className="py-2 pr-3 text-ink-soft">
                    {run ? run.ranAt : "Never"}
                  </td>
                  <td className="py-2 pr-3 text-ink">{run?.status ?? "—"}</td>
                  <td className="py-2 pr-3 text-ink-soft">
                    {ageMinutes === null ? "—" : `${ageMinutes} min`}
                  </td>
                  <td
                    className={
                      stale
                        ? "py-2 pr-3 font-semibold text-blood"
                        : "py-2 pr-3 font-semibold text-safe"
                    }
                  >
                    {stale ? "Stale" : "OK"}
                  </td>
                  <td className="max-w-xs break-words py-2 pr-3 font-mono text-[11px] text-ink-soft">
                    {run?.summary ? JSON.stringify(run.summary) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink">Recent failed alerts</h2>
          <form action={retryFailedAlertsAction}>
            <button
              type="submit"
              className="btn btn-outline min-h-11 px-4 text-[13px]"
            >
              Retry failed alerts
            </button>
          </form>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase text-ink-soft">
                <th className="py-2 pr-3">Request</th>
                <th className="py-2 pr-3">Channel</th>
                <th className="py-2 pr-3">Error</th>
                <th className="py-2 pr-3">When</th>
              </tr>
            </thead>
            <tbody>
              {failed.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-ink-soft">
                    No failed alerts.
                  </td>
                </tr>
              )}
              {failed.map((row) => (
                <tr key={`${row.requestId}-${row.channel}-${row.createdAt}`} className="border-b border-line">
                  <td className="py-2 pr-3 font-mono text-ink">
                    {row.shortCode ?? row.requestId.slice(0, 8)}
                  </td>
                  <td className="py-2 pr-3 text-ink">{row.channel}</td>
                  <td className="py-2 pr-3 text-blood">
                    {row.deliveryError ?? row.error ?? row.lastRetryError ?? "—"}
                  </td>
                  <td className="py-2 pr-3 text-ink-soft">{row.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
