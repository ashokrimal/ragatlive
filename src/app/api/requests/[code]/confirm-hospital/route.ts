import { NextResponse } from "next/server";

import { confirmHospitalRequest, getHospitalConfirmation, getRequestByCode } from "@/server/db";
import { toPublicRequest } from "@/shared/serialize";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ code: string }> };

export async function GET(request: Request, { params }: Context) {
  const { code } = await params;
  const requestRecord = await getRequestByCode(code);
  if (!requestRecord) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }
  const info = await getHospitalConfirmation(code);
  return NextResponse.json(
    {
      shortCode: requestRecord.shortCode,
      bloodGroup: requestRecord.bloodGroup,
      hospitalName: requestRecord.hospitalName,
      city: requestRecord.city,
      district: requestRecord.district,
      status: requestRecord.status,
      confirmed: info.confirmed,
      confirmedAt: info.confirmedAt,
      confirmedByName: info.confirmedByName,
      confirmedByRole: info.confirmedByRole,
      pending: info.pending,
      expiresAt: info.expiresAt,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request, { params }: Context) {
  const { code } = await params;
  const attempt = await rateLimit(
    `confirm-hospital:${code.trim().toUpperCase()}:${clientIp(request)}`,
    LIMITS.renewPerCode,
  );
  if (!attempt.allowed) {
    return rateLimited(attempt, "Too many attempts. Please wait a few minutes.");
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const token = String(body.token ?? "").trim();
  const name = String(body.name ?? "").trim();
  const role = String(body.role ?? "").trim();
  if (!token) {
    return NextResponse.json({ error: "This confirmation link has no token." }, { status: 400 });
  }
  if (!name || !role) {
    return NextResponse.json({ error: "Name and role are required." }, { status: 400 });
  }

  const ok = await confirmHospitalRequest(code, token, name, role);
  if (!ok) {
    return NextResponse.json(
      {
        error:
          "This confirmation link is invalid, has already been used, or the request is closed.",
      },
      { status: 403 },
    );
  }
  const updated = await getRequestByCode(code);
  return NextResponse.json(
    { ok: true, request: updated ? toPublicRequest(updated) : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}