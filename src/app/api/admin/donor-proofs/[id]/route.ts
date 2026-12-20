import { NextResponse } from "next/server";
import {
  getAdminSessionFromRequest,
  isAdminAuthorized,
  recordAdminAction,
} from "@/server/auth/admin";
import { getDonorProof, markDonorProofViewed } from "@/server/db";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const { id } = await params;
  const proof = await getDonorProof(id);
  if (!proof) {
    return NextResponse.json({ error: "Proof not found." }, { status: 404 });
  }
  await markDonorProofViewed(proof.donorId).catch(() => undefined);
  const actor = getAdminSessionFromRequest(request) ?? "api";
  await recordAdminAction(actor, "donor_proof.view", proof.donorId);
  return new NextResponse(new Uint8Array(proof.data), {
    headers: {
      "Content-Type": proof.mimeType,
      "Content-Disposition": `inline; filename="${proof.fileName.replace(/["\r\n]/g, "")}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}