import { NextResponse } from "next/server";
import {
  createDonorOffer,
  getDonorById,
  getDonorByPhone,
  getRequestByCode,
  isPhoneVerified,
} from "@/server/db";
import { donorFromRequest } from "@/server/donor-device";
import { guardDonorOffer } from "@/server/donor-offer-guard";
import { clientIp, rateLimit, rateLimited } from "@/server/rate-limit";
import { normalizePhone } from "@/shared/utils";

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

  const attempt = await rateLimit(
    `offer:${found.id}:${clientIp(request)}`,
    { limit: 10, windowMs: 60_000 },
  );
  if (!attempt.allowed) {
    return rateLimited(attempt, "Too many offers. Please wait a minute.");
  }

  const donorName = String(body.donorName ?? "").trim().slice(0, 100);
  if (donorName.length < 2) {
    return NextResponse.json(
      { error: "Please enter your name." },
      { status: 400 },
    );
  }

  // A claimed device already proved the number with an OTP. A plain browser
  // must send the number and have a fresh verification for it.
  const claim = donorFromRequest(request);
  const suppliedPhone = normalizePhone(String(body.phone ?? ""));
  if (claim && suppliedPhone && suppliedPhone !== claim.phone) {
    return NextResponse.json(
      { error: "That number does not belong to this device claim." },
      { status: 403 },
    );
  }
  const phone = claim?.phone ?? suppliedPhone;
  if (!phone) {
    return NextResponse.json(
      {
        error:
          "Register and verify your number at /donor first, then come back to this page.",
        field: "phone",
      },
      { status: 403 },
    );
  }

  const verified = claim ? true : await isPhoneVerified(phone);
  const donor = claim
    ? await getDonorById(claim.donorId)
    : await getDonorByPhone(phone);
  const guard = guardDonorOffer({
    verified,
    donor,
    requestBloodGroup: found.bloodGroup,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const etaRaw = Number(body.etaMinutes ?? 60);
  const etaMinutes = Number.isFinite(etaRaw)
    ? Math.min(24 * 60, Math.max(5, Math.round(etaRaw)))
    : 60;

  const offer = await createDonorOffer({
    requestId: found.id,
    donorName,
    etaMinutes,
  });

  return NextResponse.json({ ok: true, offer }, { status: 201 });
}
