import { NextResponse } from "next/server";
import {
  deleteDonorProof,
  getDonorById,
  getDonorProof,
  upsertDonorProof,
} from "@/server/db";
import { donorFromRequest } from "@/server/donor-device";
import { validateDonorProof } from "@/shared/donor-proof";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const claim = donorFromRequest(request);
  if (!claim) {
    return NextResponse.json({ error: "Verify your phone first." }, { status: 401 });
  }
  const proof = await getDonorProof(claim.donorId).catch(() => null);
  return NextResponse.json({
    hasProof: Boolean(proof),
    fileName: proof?.fileName ?? null,
    uploadedAt: proof?.uploadedAt ?? null,
  });
}

export async function POST(request: Request) {
  const claim = donorFromRequest(request);
  if (!claim) {
    return NextResponse.json({ error: "Verify your phone first." }, { status: 401 });
  }
  const limited = await rateLimit(
    `donor-proof:${clientIp(request)}`,
    LIMITS.registerDonorPerIp,
  );
  if (!limited.allowed) {
    return rateLimited(limited, "Too many uploads. Please wait a few minutes.");
  }
  const donor = await getDonorById(claim.donorId);
  if (!donor || donor.phone !== claim.phone) {
    return NextResponse.json({ error: "Verify your phone first." }, { status: 401 });
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a file." }, { status: 400 });
  }
  const error = validateDonorProof(file.type, file.size);
  if (error) {
    return NextResponse.json({ error }, { status: 400 });
  }
  const data = Buffer.from(await file.arrayBuffer());
  await upsertDonorProof({
    donorId: donor.id,
    fileName: file.name.slice(0, 200),
    mimeType: file.type,
    sizeBytes: data.length,
    data,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const claim = donorFromRequest(request);
  if (!claim) {
    return NextResponse.json({ error: "Verify your phone first." }, { status: 401 });
  }
  const deleted = await deleteDonorProof(claim.donorId);
  return NextResponse.json({ ok: true, deleted });
}