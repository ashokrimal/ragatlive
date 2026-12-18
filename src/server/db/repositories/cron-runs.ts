import { getPool, ready } from "../client";
import { memRecordCronRun, memListLatestCronRuns } from "../memory";

export type CronRunStatus = "SUCCESS" | "FAILED";

export interface CronRun {
  id: string;
  job: string;
  status: CronRunStatus;
  summary: Record<string, unknown> | null;
  ranAt: string;
}

interface CronRunRow {
  id: string;
  job: string;
  status: CronRunStatus;
  summary: unknown;
  ran_at: Date;
}

function mapCronRun(row: CronRunRow): CronRun {
  return {
    id: row.id,
    job: row.job,
    status: row.status,
    summary:
      row.summary && typeof row.summary === "object"
        ? (row.summary as Record<string, unknown>)
        : null,
    ranAt: row.ran_at.toISOString(),
  };
}

export async function recordCronRun(
  job: string,
  status: CronRunStatus,
  summary: Record<string, unknown> | null = null,
): Promise<CronRun> {
  if (!(await ready())) return memRecordCronRun(job, status, summary);
  const { rows } = await getPool().query<CronRunRow>(
    `INSERT INTO cron_runs (id, job, status, summary, ran_at)
     VALUES (gen_random_uuid(), $1, $2, $3::jsonb, now())
     RETURNING id, job, status, summary, ran_at`,
    [job, status, JSON.stringify(summary ?? null)],
  );
  return mapCronRun(rows[0]);
}

export async function listLatestCronRuns(): Promise<CronRun[]> {
  if (!(await ready())) return memListLatestCronRuns();
  const { rows } = await getPool().query<CronRunRow>(
    `SELECT DISTINCT ON (job) id, job, status, summary, ran_at
       FROM cron_runs
      ORDER BY job, ran_at DESC`,
  );
  return rows.map(mapCronRun);
}
