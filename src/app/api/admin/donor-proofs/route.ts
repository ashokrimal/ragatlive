import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/server/auth/admin";
import { listDonorProofs } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const proofs = await listDonorProofs();
  return NextResponse.json({ proofs, count: proofs.length });
}