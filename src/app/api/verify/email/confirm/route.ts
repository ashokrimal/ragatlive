import { NextResponse } from "next/server";

import { verifyEmailOtp } from "@/server/db";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { normalizeEmail } from "@/shared/utils";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const perIp = await rateLimit(`email-otp-confirm:${clientIp(request)}`, {
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!perIp.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Try again later." },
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
  const code = String(body.code ?? "").trim();
  if (!email) {
    return NextResponse.json(
      { error: "Enter a valid email address.", field: "email" },
      { status: 400 },
    );
  }
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { error: "Enter the 6-digit code sent to your email." },
      { status: 400 },
    );
  }

  const result = await verifyEmailOtp(email, code);
  if (!result.ok) {
    const message =
      result.reason === "expired"
        ? "That code has expired. Send a new one."
        : result.reason === "too-many-attempts"
          ? "Too many wrong attempts. Send a new code."
          : "That code is not correct.";
    return NextResponse.json({ error: message }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
