import { NextResponse } from "next/server";

import { getDonorById, getRequestByCode } from "@/server/db";
import { donorFromRequest } from "@/server/donor-device";
import { recordDonorCheckInAtHospital } from "@/features/requests/service";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, { params }: Context) {
  const { code } = await params;

  const claim = donorFromRequest(request);
  if (!claim) {
    return NextResponse.json({ error: "Verify your phone first." }, { status: 401 });
  }

  const donor = await getDonorById(claim.donorId);
  if (!donor || donor.phone !== claim.phone) {
    return NextResponse.json({ error: "Verify your phone first." }, { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const found = await getRequestByCode(code);
  if (!found) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }
  if (found.status !== "ACTIVE") {
    return NextResponse.json(
      { error: `This request is already ${found.status.toLowerCase()}.` },
      { status: 409 },
    );
  }

  const donorPhone = String(body.donorPhone ?? body.phone ?? "").trim();
  if (!donorPhone) {
    return NextResponse.json({ error: "Missing donorPhone." }, { status: 400 });
  }
  if (donorPhone !== claim.phone) {
    return NextResponse.json({ error: "Verify your phone first." }, { status: 401 });
  }

  const statusRaw = String(body.status ?? "AT_HOSPITAL").toUpperCase();
  const status =
    statusRaw === "DONATED" ? "DONATED" : "AT_HOSPITAL";
  const proofFileName =
    body.proofFileName != null ? String(body.proofFileName).trim() || null : null;

  const result = await recordDonorCheckInAtHospital(
    found.shortCode,
    donorPhone,
    status,
    proofFileName,
  );
  if (!result) {
    return NextResponse.json(
      { error: "Could not record check-in." },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, status });
}
