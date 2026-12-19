import { recordCronRun, type CronRunStatus } from "@/server/db";

export const CRON_JOBS = [
  { job: "expire", schedule: "Daily", maxAgeMinutes: 26 * 60 },
  { job: "retry-alerts", schedule: "Daily", maxAgeMinutes: 26 * 60 },
  { job: "purge", schedule: "Daily", maxAgeMinutes: 26 * 60 },
  { job: "donor-refresh", schedule: "Daily", maxAgeMinutes: 26 * 60 },
  { job: "predictive-alerts", schedule: "Weekly", maxAgeMinutes: 8 * 24 * 60 },
  { job: "renew-reminders", schedule: "Every 5 minutes", maxAgeMinutes: 20 },
  { job: "monitoring", schedule: "Every hour", maxAgeMinutes: 90 },
  { job: "weekly-impact", schedule: "Weekly", maxAgeMinutes: 8 * 24 * 60 },
] as const;

export type CronJobName = (typeof CRON_JOBS)[number]["job"];

/** Record a cron result without ever breaking the sweep itself. */
export async function logCronRun(
  job: CronJobName,
  status: CronRunStatus,
  summary: Record<string, unknown> = {},
): Promise<void> {
  try {
    await recordCronRun(job, status, summary);
  } catch (error) {
    console.error(
      "[ragatlive] could not record cron run",
      job,
      (error as Error).message,
    );
  }
}

export function cronRunStaleness(
  job: string,
  lastRanAt: string | null | undefined,
  now = Date.now(),
): { stale: boolean; ageMinutes: number | null; maxAgeMinutes: number } {
  const config = CRON_JOBS.find((item) => item.job === job);
  const maxAgeMinutes = config?.maxAgeMinutes ?? 26 * 60;
  if (!lastRanAt) return { stale: true, ageMinutes: null, maxAgeMinutes };
  const time = Date.parse(lastRanAt);
  if (!Number.isFinite(time)) {
    return { stale: true, ageMinutes: null, maxAgeMinutes };
  }
  const ageMinutes = Math.max(0, Math.floor((now - time) / 60_000));
  return { stale: ageMinutes > maxAgeMinutes, ageMinutes, maxAgeMinutes };
}
