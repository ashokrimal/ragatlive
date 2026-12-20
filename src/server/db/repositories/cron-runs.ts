import { Prisma, type CronRun as PrismaCronRun } from "@/generated/prisma/client";
import { makeId } from "@/shared/utils";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import { memRecordCronRun, memListLatestCronRuns } from "../memory";

export type CronRunStatus = "SUCCESS" | "FAILED";

export interface CronRun {
  id: string;
  job: string;
  status: CronRunStatus;
  summary: Record<string, unknown> | null;
  ranAt: string;
}

function mapCronRun(row: PrismaCronRun): CronRun {
  return {
    id: row.id,
    job: row.job,
    status: row.status as CronRunStatus,
    summary:
      row.summary && typeof row.summary === "object"
        ? (row.summary as Record<string, unknown>)
        : null,
    ranAt: row.ranAt.toISOString(),
  };
}

export async function recordCronRun(
  job: string,
  status: CronRunStatus,
  summary: Record<string, unknown> | null = null,
): Promise<CronRun> {
  if (!(await ready())) return memRecordCronRun(job, status, summary);
  const created = await getPrisma().cronRun.create({
    data: {
      id: makeId(),
      job,
      status,
      ...(summary
        ? { summary: summary as Prisma.InputJsonValue }
        : {}),
    },
  });
  return mapCronRun(created);
}

export async function listLatestCronRuns(): Promise<CronRun[]> {
  if (!(await ready())) return memListLatestCronRuns();
  const rows = await getPrisma().cronRun.findMany({
    orderBy: { ranAt: "desc" },
    distinct: ["job"],
  });
  return rows.map(mapCronRun);
}
