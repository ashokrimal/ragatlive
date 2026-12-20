import { NextResponse } from "next/server";

import { isAdminAuthorized } from "@/server/auth/admin";
import { issueHospitalConfirmation, revokeHospitalConfirmation } from "@/server/db";
import { rateLimit, clientIp } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const ip = clientIp(request);
  const limited = await rateLimit(`admin-hospital-confirm:${ip}`, {
    limit: 30,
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
  const code = String(body.code ?? "").trim();
  if (!code) {
    return NextResponse.json({ error: "Missing request code." }, { status: 400 });
  }
  const result = await issueHospitalConfirmation(code);
  if (!result) {
    return NextResponse.json(
      { error: "Request not found or not active." },
      { status: 404 },
    );
  }
  return NextResponse.json(
    { ok: true, token: result.token, expiresAt: result.expiresAt },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const code = String(body.code ?? "").trim();
  if (!code) {
    return NextResponse.json({ error: "Missing request code." }, { status: 400 });
  }
  await revokeHospitalConfirmation(code);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}