import { NextResponse } from "next/server";
import {
  cancelForAbuse,
  countAbuseReports,
  getRequestByCode,
  listAbuseReports,
  recordAbuseReport,
} from "@/server/db";
import { bearerMatches } from "@/server/auth/cron";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/server/rate-limit";
import {
  ABUSE_REASONS,
  reporterKey,
  shouldAutoTakedown,
} from "@/server/reports";
import { normalizePhone } from "@/shared/utils";

/**
 * Abuse reports.
 *
 * Anyone can flag a live request as fake, wrong or abusive without an account.
 * One number (or one connection, if left anonymous) counts once per request,
 * and only three distinct reporters close a request — so a single person can
 * never take down someone's request, while a fake listing stops collecting
 * phone calls quickly. Closing sets the status to CANCELLED, which hides the
 * contact number everywhere and removes it from the active board.
 */

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const shortCode = String(body.shortCode ?? "").trim().toUpperCase();
  const reason = String(body.reason ?? "").trim().toUpperCase();
  const details = String(body.details ?? "").trim();
  const phone = normalizePhone(String(body.contactPhone ?? ""));

  if (!/^R\\d{3,6}$/.test(shortCode)) {
    return NextResponse.json(
      { error: "Send a valid request code.", field: "shortCode" },
      { status: 400 },
    );
  }
  if (!(ABUSE_REASONS as readonly string[]).includes(reason)) {
    return NextResponse.json(
      { error: "Choose why you are reporting this request.", field: "reason" },
      { status: 400 },
    );
  }

  const existing = await getRequestByCode(shortCode);
  if (!existing) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }
  if (existing.status !== "ACTIVE") {
    return NextResponse.json(
      { error: `This request is already ${existing.status.toLowerCase()}.` },
      { status: 409 },
    );
  }

  // A reporter can only flag the same request once; the limits stop a script
  // from mass-reporting different requests from one number or address.
  const key = reporterKey(phone, clientIp(request));

  const perReporter = await rateLimit(
    `report:${key}`,
    LIMITS.reportPerReporter,
  );
  if (!perReporter.allowed) {
    return rateLimited(
      perReporter,
      "Too many reports from this number. Please wait before reporting again.",
    );
  }
  const perIp = await rateLimit(
    `report-ip:${clientIp(request)}`,
    LIMITS.reportPerIp,
  );
  if (!perIp.allowed) {
    return rateLimited(
      perIp,
      "Too many reports from this connection. Please wait before reporting again.",
    );
  }

  const recorded = await recordAbuseReport({
    requestId: existing.id,
    shortCode: existing.shortCode,
    reason,
    details: details || null,
    reporterPhone: phone,
    reporterKey: key,
  });

  const reports = await countAbuseReports(existing.shortCode);
  const takenDown = shouldAutoTakedown(reports)
    ? await cancelForAbuse(existing.shortCode)
    : false;

  return NextResponse.json({
    ok: true,
    recorded,
    reports,
    takenDown,
    message: takenDown
      ? "This request has been closed and its contact number hidden while it is reviewed."
      : recorded
        ? "Thank you — the report is recorded."
        : "You have already reported this request.",
  });
}

/**
 * Moderator view of the reports. Requires REPORTS_SECRET (or CRON_SECRET) as a
 * Bearer token and returns 404 when no secret is configured, so an unconfigured
 * deployment never exposes reporters' numbers.
 */
export async function GET(request: Request) {
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  if (!bearerMatches(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? undefined;
  const reports = await listAbuseReports(code, 100);
  return NextResponse.json(
    { reports, count: reports.length },
    { headers: { "Cache-Control": "no-store" } },
  );
}
