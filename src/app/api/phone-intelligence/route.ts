import { NextResponse } from "next/server";
import {
  lookupPhoneIntelligence,
  phoneIntelligenceConfig,
  validatePhone,
} from "@/server/phone-intelligence/client";
import { bearerMatches } from "@/server/auth/cron";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return bearerMatches(request.headers.get("authorization"), secret);
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const phone = searchParams.get("phone");
  const normalized = validatePhone(phone);
  if (!normalized) {
    return NextResponse.json(
      { error: "Missing or invalid 'phone' query parameter." },
      { status: 400 },
    );
  }

  if (!phoneIntelligenceConfig().configured) {
    return NextResponse.json(
      { error: "Phone Intelligence provider is not configured." },
      { status: 503 },
    );
  }

  const result = await lookupPhoneIntelligence(normalized);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status ?? 502 },
    );
  }
  return NextResponse.json(result.data);
}
