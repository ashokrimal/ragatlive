import { getActiveCountryPack } from "@/data/countries";
import { NextResponse } from "next/server";
import { verifyPhoneOtp } from "@/server/db";
import { normalizePhone } from "@/shared/utils";
import { rateLimit, clientIp } from "@/server/rate-limit";

const COUNTRY = getActiveCountryPack();

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const perIp = await rateLimit(`otp-verify-ip:${ip}`, { limit: 20, windowMs: 60 * 60 * 1000 });
  if (!perIp.allowed) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const phone = normalizePhone(String(body.phone ?? "").trim());
  const code = String(body.code ?? "").trim();
  if (!phone) {
    return NextResponse.json(
      { error: `Enter a valid ${COUNTRY.demonym} mobile number (${COUNTRY.phone.placeholderHint}).`, field: "phone" },
      { status: 400 },
    );
  }
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { error: "Enter the 6-digit code.", field: "code" },
      { status: 400 },
    );
  }

  const result = await verifyPhoneOtp(phone, code);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason ?? "verification-failed" },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, phone });
}
