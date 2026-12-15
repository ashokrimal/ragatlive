import {
  tierForAmount,
  type Supporter,
} from "@/data/supporters";
import { getPool, ready } from "../client";
import {
  memAddSponsorReport,
  memApproveSponsorReport,
  memHideSponsorReport,
  memListSponsorReports,
} from "../memory";

/**
 * Payment reports from the /support page.
 *
 * A donor with no GitHub account can say they sent money. The report lands as
 * PENDING and stays off the page until the owner confirms the money arrived
 * (`/api/admin/sponsors`). Only an approved report with a public name reaches
 * the supporter wall.
 */

export const SPONSOR_METHODS = [
  "esewa",
  "khalti",
  "connectips",
  "global-ime",
  "github",
  "kofi",
  "other",
] as const;

export type SponsorMethod = (typeof SPONSOR_METHODS)[number];

export type SponsorReportStatus = "PENDING" | "APPROVED" | "HIDDEN";

export interface SponsorReportInput {
  method: SponsorMethod;
  amount?: number | null;
  donorName?: string | null;
  message?: string | null;
  /** Date the donor sent the money, as YYYY-MM-DD. */
  reportedOn: string;
}

export interface SponsorReport {
  id: string;
  method: SponsorMethod;
  amount: number | null;
  donorName: string | null;
  message: string | null;
  reportedOn: string;
  status: SponsorReportStatus;
  createdAt: string;
  reviewedAt: string | null;
}

interface SponsorReportRow {
  id: string;
  method: string;
  amount: number | null;
  donor_name: string | null;
  message: string | null;
  reported_on: string;
  status: string;
  created_at: Date;
  reviewed_at: Date | null;
}

function mapReport(row: SponsorReportRow): SponsorReport {
  return {
    id: row.id,
    method: row.method as SponsorMethod,
    amount: row.amount ?? null,
    donorName: row.donor_name ?? null,
    message: row.message ?? null,
    reportedOn: row.reported_on,
    status: row.status as SponsorReportStatus,
    createdAt: new Date(row.created_at).toISOString(),
    reviewedAt: row.reviewed_at ? new Date(row.reviewed_at).toISOString() : null,
  };
}

// The in-memory store uses camelCase fields, not column names.
type MemorySponsorReport = {
  id: string;
  method: string;
  amount: number | null;
  donorName: string | null;
  message: string | null;
  reportedOn: string;
  status: SponsorReportStatus;
  createdAt: string;
  reviewedAt: string | null;
};

function mapMemoryReport(row: MemorySponsorReport): SponsorReport {
  return {
    id: row.id,
    method: row.method as SponsorMethod,
    amount: row.amount,
    donorName: row.donorName,
    message: row.message,
    reportedOn: row.reportedOn,
    status: row.status,
    createdAt: row.createdAt,
    reviewedAt: row.reviewedAt,
  };
}

// `reported_on` is a date, not a timestamp. Read it as text so a server in
// another timezone never shifts the day the donor chose.
const SELECT_COLUMNS = `id, method, amount, donor_name, message,
  to_char(reported_on, 'YYYY-MM-DD') AS reported_on, status, created_at, reviewed_at`;

export async function addSponsorReport(
  input: SponsorReportInput,
): Promise<SponsorReport> {
  if (!(await ready())) {
    return mapMemoryReport(
      memAddSponsorReport({
        method: input.method,
        amount: input.amount ?? null,
        donorName: input.donorName ?? null,
        message: input.message ?? null,
        reportedOn: input.reportedOn,
      }),
    );
  }
  const { rows } = await getPool().query<SponsorReportRow>(
    `INSERT INTO sponsor_reports (id, method, amount, donor_name, message, reported_on)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, $5::date)
     RETURNING ${SELECT_COLUMNS}`,
    [
      input.method,
      input.amount ?? null,
      input.donorName?.trim() || null,
      input.message?.trim() || null,
      input.reportedOn,
    ],
  );
  return mapReport(rows[0]);
}

export async function listSponsorReports(
  status?: SponsorReportStatus,
): Promise<SponsorReport[]> {
  if (!(await ready())) {
    return memListSponsorReports(status).map(mapMemoryReport);
  }
  const { rows } = await getPool().query<SponsorReportRow>(
    status
      ? `SELECT ${SELECT_COLUMNS} FROM sponsor_reports
          WHERE status = $1 ORDER BY reported_on DESC, created_at DESC`
      : `SELECT ${SELECT_COLUMNS} FROM sponsor_reports
          ORDER BY reported_on DESC, created_at DESC`,
    status ? [status] : [],
  );
  return rows.map(mapReport);
}

export async function approveSponsorReport(id: string): Promise<boolean> {
  if (!(await ready())) return memApproveSponsorReport(id);
  const { rowCount } = await getPool().query(
    `UPDATE sponsor_reports SET status = 'APPROVED', reviewed_at = now()
      WHERE id = $1::uuid AND status = 'PENDING'`,
    [id],
  );
  return (rowCount ?? 0) > 0;
}

export async function hideSponsorReport(id: string): Promise<boolean> {
  if (!(await ready())) return memHideSponsorReport(id);
  const { rowCount } = await getPool().query(
    `UPDATE sponsor_reports SET status = 'HIDDEN', reviewed_at = now()
      WHERE id = $1::uuid AND status <> 'HIDDEN'`,
    [id],
  );
  return (rowCount ?? 0) > 0;
}

/**
 * The public supporter wall: approved reports that carry a public name. An
 * anonymous report is never listed, and a report with no amount gets the seed
 * badge.
 */
export async function listApprovedSupporters(): Promise<Supporter[]> {
  const approved = await listSponsorReports("APPROVED");
  return approved
    .filter((r) => (r.donorName ?? "").trim().length > 0)
    .map((r) => ({
      name: r.donorName!.trim(),
      tier: tierForAmount(r.amount),
      message: r.message?.trim() || undefined,
      date: r.reportedOn,
    }));
}
