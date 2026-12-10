import { NextResponse } from "next/server";

import { issueEmailOtp } from "@/server/db";
import { emailAlertConfig, sendOtpEmail } from "@/server/email/client";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { normalizeEmail } from "@/shared/utils";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const perIp = await rateLimit(`email-otp-ip:${clientIp(request)}`, {
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (!perIp.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Try again later." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = normalizeEmail(String(body.email ?? ""));
  if (!email) {
    return NextResponse.json(
      { error: "Enter a valid email address.", field: "email" },
      { status: 400 },
    );
  }

  const perEmail = await rateLimit(`email-otp-address:${email}`, {
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!perEmail.allowed) {
    return NextResponse.json(
      { error: "Too many codes for this address. Try again later." },
      { status: 429 },
    );
  }

  if (!emailAlertConfig().configured) {
    return NextResponse.json(
      { error: "Email sending is not set up on this deployment yet." },
      { status: 503 },
    );
  }

  const { code, expiresAt } = await issueEmailOtp(email);
  const sent = await sendOtpEmail(email, code);
  if (!sent.ok) {
    return NextResponse.json(
      { error: "Could not send the email. Try again later." },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: true, expiresAt });
}
