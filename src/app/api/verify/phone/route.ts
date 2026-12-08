import { NextResponse } from "next/server";
import { issuePhoneOtp } from "@/server/db";
import { sendSms } from "@/server/sms";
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
  if (!phone) {
    return NextResponse.json(
      { error: "Enter a valid Nepali mobile number (98XXXXXXXX).", field: "phone" },
      { status: 400 },
    );
  }

  const { code, expiresAt } = await issuePhoneOtp(phone);
  const sent = await sendSms(phone, `Your RagatLive verification code is ${code}. It expires in 5 minutes.`);
  if (!sent.ok) {
    return NextResponse.json(
      { error: sent.error ?? "Could not send SMS." },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: true, phone, expiresAt });
}
