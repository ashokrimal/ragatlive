import {
  tierForAmount,
  type Supporter,
} from "@/data/supporters";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId } from "@/shared/utils";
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

// `reported_on` is a date, not a timestamp. Keep it at UTC midnight and read it
// back as YYYY-MM-DD so a server in another timezone never shifts the day.
function parseReportedOn(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function formatReportedOn(value: Date): string {
  return value.toISOString().slice(0, 10);
}

interface SponsorReportRow {
  id: string;
  method: string;
  amount: number | null;
  donorName: string | null;
  message: string | null;
  reportedOn: Date;
  status: string;
  createdAt: Date;
  reviewedAt: Date | null;
}

function mapReport(row: SponsorReportRow): SponsorReport {
  return {
    id: row.id,
    method: row.method as SponsorMethod,
    amount: row.amount ?? null,
    donorName: row.donorName ?? null,
    message: row.message ?? null,
    reportedOn: formatReportedOn(row.reportedOn),
    status: row.status as SponsorReportStatus,
    createdAt: row.createdAt.toISOString(),
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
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
  const row = await getPrisma().sponsorReport.create({
    data: {
      id: makeId(),
      method: input.method,
      amount: input.amount ?? null,
      donorName: input.donorName?.trim() || null,
      message: input.message?.trim() || null,
      reportedOn: parseReportedOn(input.reportedOn),
    },
  });
  return mapReport(row);
}

export async function listSponsorReports(
  status?: SponsorReportStatus,
): Promise<SponsorReport[]> {
  if (!(await ready())) {
    return memListSponsorReports(status).map(mapMemoryReport);
  }
  const rows = await getPrisma().sponsorReport.findMany({
    where: status ? { status } : undefined,
    orderBy: [{ reportedOn: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(mapReport);
}

export async function approveSponsorReport(id: string): Promise<boolean> {
  if (!(await ready())) return memApproveSponsorReport(id);
  const result = await getPrisma().sponsorReport.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "APPROVED", reviewedAt: new Date() },
  });
  return result.count > 0;
}

export async function hideSponsorReport(id: string): Promise<boolean> {
  if (!(await ready())) return memHideSponsorReport(id);
  const result = await getPrisma().sponsorReport.updateMany({
    where: { id, status: { not: "HIDDEN" } },
    data: { status: "HIDDEN", reviewedAt: new Date() },
  });
  return result.count > 0;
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
