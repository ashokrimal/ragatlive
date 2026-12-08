import { NextResponse } from "next/server";
import { verifyPhoneOtp } from "@/server/db";
import { normalizePhone } from "@/shared/utils";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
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
      { error: "Enter a valid Nepali mobile number (98XXXXXXXX).", field: "phone" },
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
