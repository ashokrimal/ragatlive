import { getPool, ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId } from "@/shared/utils";
import {
  memCancelForAbuse,
  memCountAbuseReports,
  memListAbuseReports,
  memRecordAbuseReport,
} from "../memory";

export interface AbuseReportInput {
  requestId: string;
  shortCode: string;
  reason: string;
  details: string | null;
  reporterPhone: string | null;
  /** Normalised reporter identity: their number, or their address if anonymous. */
  reporterKey: string;
}

/** Record one report. Returns false when this reporter already reported it. */
export async function recordAbuseReport(
  input: AbuseReportInput,
): Promise<boolean> {
  if (!(await ready())) return memRecordAbuseReport(input);
  // ON CONFLICT DO NOTHING matches the expression unique index on
  // (upper(short_code), reporter_key), which Prisma cannot declare.
  const result = await getPrisma().abuseReport.createMany({
    data: [
      {
        id: makeId(),
        requestId: input.requestId,
        shortCode: input.shortCode.toUpperCase(),
        reason: input.reason,
        details: input.details?.slice(0, 500) ?? null,
        reporterPhone: input.reporterPhone,
        reporterKey: input.reporterKey,
      },
    ],
    skipDuplicates: true,
  });
  return result.count > 0;
}

/** Distinct reporters, not raw rows, decide when a request is taken down. */
export async function countAbuseReports(shortCode: string): Promise<number> {
  if (!(await ready())) return memCountAbuseReports(shortCode);
  const rows = await getPrisma().abuseReport.findMany({
    where: { shortCode: { equals: shortCode, mode: "insensitive" } },
    distinct: ["reporterKey"],
    select: { reporterKey: true },
  });
  return rows.length;
}

/** Hide an abusive/fake request: CANCELLED closes it and hides its number. */
export async function cancelForAbuse(shortCode: string): Promise<boolean> {
  if (!(await ready())) return memCancelForAbuse(shortCode);
  // blood_requests is not migrated to Prisma yet, so this stays on `pg`.
  const { rowCount } = await getPool().query(
    `UPDATE blood_requests
        SET status = 'CANCELLED'
      WHERE upper(short_code) = upper($1) AND status = 'ACTIVE'`,
    [shortCode],
  );
  return (rowCount ?? 0) > 0;
}

export interface AbuseReportRow {
  shortCode: string;
  reason: string;
  details: string | null;
  reporterPhone: string | null;
  createdAt: string;
}

/** Moderator view of reports, newest first. */
export async function listAbuseReports(
  shortCode?: string,
  limit = 100,
): Promise<AbuseReportRow[]> {
  if (!(await ready())) return memListAbuseReports(shortCode, limit);
  const rows = await getPrisma().abuseReport.findMany({
    where: shortCode
      ? { shortCode: { equals: shortCode, mode: "insensitive" } }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      shortCode: true,
      reason: true,
      details: true,
      reporterPhone: true,
      createdAt: true,
    },
  });
  return rows.map((row) => ({
    shortCode: row.shortCode,
    reason: row.reason,
    details: row.details,
    reporterPhone: row.reporterPhone,
    createdAt: row.createdAt.toISOString(),
  }));
}
