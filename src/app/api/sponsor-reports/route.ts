import { NextResponse } from "next/server";
import {
  addSponsorReport,
  SPONSOR_METHODS,
  type SponsorMethod,
} from "@/server/db";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/server/rate-limit";

/**
 * Payment reports from the /support page.
 *
 * A donor with no GitHub account can say they sent money. The report is stored
 * as PENDING and stays off the public page until the owner confirms it. The
 * form never asks for a phone number, an email, a card number or a screenshot,
 * and this route keeps only the method, date, amount and optional public name
 * and message.
 */

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EARLIEST_DATE = "2020-01-01";
const MAX_AMOUNT = 1_000_000;
const NAME_MAX = 60;
const MESSAGE_MAX = 140;

function text(value: unknown): string {
  return String(value ?? "").trim();
}

export async function POST(request: Request) {
  const limited = await rateLimit(
    `sponsor-report:${clientIp(request)}`,
    LIMITS.sponsorReportPerIp,
  );
  if (!limited.allowed) {
    return rateLimited(
      limited,
      "Too many reports from this connection. Please wait and try again.",
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const method = text(body.method);
  if (!(SPONSOR_METHODS as readonly string[]).includes(method)) {
    return NextResponse.json(
      { error: "Choose how you sent the money.", field: "method" },
      { status: 400 },
    );
  }

  const reportedOn = text(body.reportedOn);
  const parsed = DATE_RE.test(reportedOn)
    ? new Date(`${reportedOn}T00:00:00Z`)
    : null;
  const today = new Date().toISOString().slice(0, 10);
  if (
    !parsed ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== reportedOn
  ) {
    return NextResponse.json(
      { error: "Choose the date you sent the money.", field: "reportedOn" },
      { status: 400 },
    );
  }
  if (reportedOn > today || reportedOn < EARLIEST_DATE) {
    return NextResponse.json(
      { error: "The date cannot be in the future.", field: "reportedOn" },
      { status: 400 },
    );
  }

  let amount: number | null = null;
  const rawAmount = body.amount;
  if (rawAmount !== undefined && rawAmount !== null && rawAmount !== "") {
    const value = Number(rawAmount);
    if (!Number.isInteger(value) || value < 1 || value > MAX_AMOUNT) {
      return NextResponse.json(
        { error: "Enter the amount in rupees, or leave it empty.", field: "amount" },
        { status: 400 },
      );
    }
    amount = value;
  }

  const donorName = text(body.donorName);
  if (donorName.length > NAME_MAX) {
    return NextResponse.json(
      { error: "That name is too long.", field: "donorName" },
      { status: 400 },
    );
  }

  const message = text(body.message);
  if (message.length > MESSAGE_MAX) {
    return NextResponse.json(
      { error: "That message is too long.", field: "message" },
      { status: 400 },
    );
  }

  const report = await addSponsorReport({
    method: method as SponsorMethod,
    amount,
    donorName: donorName || null,
    message: message || null,
    reportedOn,
  });

  return NextResponse.json(
    { ok: true, id: report.id },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
