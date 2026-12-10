import { NextResponse } from "next/server";
import {
  createDonorOffer,
  getRequestByCode,
} from "@/server/db";
import { clientIp, rateLimit, rateLimited } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, { params }: Context) {
  const { code } = await params;
  const found = await getRequestByCode(code);
  if (!found) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }
  if (found.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "This request is no longer active." },
      { status: 409 },
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const donorName = String(body.donorName ?? "").trim().slice(0, 100);
  if (donorName.length < 2) {
    return NextResponse.json(
      { error: "Please enter your name." },
      { status: 400 },
    );
  }

  const etaRaw = Number(body.etaMinutes ?? 60);
  const etaMinutes = Number.isFinite(etaRaw)
    ? Math.min(24 * 60, Math.max(5, Math.round(etaRaw)))
    : 60;

  const attempt = await rateLimit(
    `offer:${found.id}:${clientIp(request)}`,
    { limit: 10, windowMs: 60_000 },
  );
  if (!attempt.allowed) {
    return rateLimited(attempt, "Too many offers. Please wait a minute.");
  }

  const offer = await createDonorOffer({
    requestId: found.id,
    donorName,
    etaMinutes,
  });

  return NextResponse.json({ ok: true, offer }, { status: 201 });
}
