import { NextResponse } from "next/server";

import { verifyPhoneOtp } from "@/server/db";
import { anonymizeRequestsByContactPhone } from "@/server/db/repositories/requests";
import { recordDataRequest } from "@/server/db";
import { normalizePhone } from "@/shared/utils";
import { rateLimit, clientIp } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = await rateLimit(`requester-delete:${ip}`, {
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (!limited.allowed) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const phone = normalizePhone(String(body.phone ?? ""));
  const code = String(body.code ?? "").trim();
  if (!phone) {
    return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  }
  if (!/^\\d{6}$/.test(code)) {
    return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
  }

  const verification = await verifyPhoneOtp(phone, code);
  if (!verification.ok) {
    return NextResponse.json({ error: "That code is not correct." }, { status: 401 });
  }

  await recordDataRequest("requester", phone, "delete");
  const deleted = await anonymizeRequestsByContactPhone(phone);

  return NextResponse.json(
    { ok: true, deleted },
    { headers: { "Cache-Control": "no-store" } },
  );
}
