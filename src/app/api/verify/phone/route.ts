import { getActiveCountryPack } from "@/data/countries";
import { NextResponse } from "next/server";
import { issuePhoneOtp } from "@/server/db";
import { sendSms } from "@/server/sms";
import { normalizePhone } from "@/shared/utils";
import { rateLimit, clientIp } from "@/server/rate-limit";
import { lookupPhoneIntelligence } from "@/server/phone-intelligence/client";

const COUNTRY = getActiveCountryPack();

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const perIp = await rateLimit(`otp-send-ip:${ip}`, { limit: 10, windowMs: 60 * 60 * 1000 });
  if (!perIp.allowed) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const phone = normalizePhone(String(body.phone ?? "").trim());
  if (!phone) {
    return NextResponse.json(
      { error: `Enter a valid ${COUNTRY.demonym} mobile number (${COUNTRY.phone.placeholderHint}).`, field: "phone" },
      { status: 400 },
    );
  }

  const perPhone = await rateLimit(`otp-send-phone:${phone}`, { limit: 5, windowMs: 60 * 60 * 1000 });
  if (!perPhone.allowed) {
    return NextResponse.json({ error: "Too many codes for this number. Try again later." }, { status: 429 });
  }

  // Reject disposable / VoIP / invalid numbers before issuing an OTP.
  if (process.env.ABSTRACT_PHONE_INTELLIGENCE_API_KEY?.trim()) {
    const intel = await lookupPhoneIntelligence(phone);
    if (intel.ok) {
      const v = intel.data.phone_validation;
      const r = intel.data.phone_risk;
      if (v?.is_valid === false) {
        return NextResponse.json(
          { error: "This phone number is not valid.", field: "phone" },
          { status: 400 },
        );
      }
      if (v?.is_voip === true) {
        return NextResponse.json(
          { error: "VoIP numbers are not accepted for verification.", field: "phone" },
          { status: 400 },
        );
      }
      if (r?.is_disposable === true) {
        return NextResponse.json(
          { error: "Disposable numbers are not accepted for verification.", field: "phone" },
          { status: 400 },
        );
      }
      if (r?.is_abuse_detected === true) {
        return NextResponse.json(
          { error: "This number cannot be verified.", field: "phone" },
          { status: 400 },
        );
      }
    }
    // Provider errors fail open so a provider outage never blocks legitimate users.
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
