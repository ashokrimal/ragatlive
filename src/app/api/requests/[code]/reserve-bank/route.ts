import { NextResponse } from "next/server";
import { getRequestByCode, releaseBankStockReservation, reserveBankStock } from "@/server/db";

type Context = { params: Promise<{ code: string }> };

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: Context) {
  const { code } = await params;
  let body: { bankId?: string; bloodGroup?: string; units?: number } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const bankId = body.bankId;
  const bloodGroup = body.bloodGroup;
  const units = Number(body.units ?? 1);
  if (!bankId || !bloodGroup) {
    return NextResponse.json({ ok: false, error: "missing" }, { status: 400 });
  }
  const found = await getRequestByCode(code);
  if (!found || found.status !== "ACTIVE") {
    return NextResponse.json({ ok: false, error: "not_active" }, { status: 409 });
  }
  const ok = await reserveBankStock({
    code,
    bankId,
    bloodGroup: bloodGroup as never,
    unitsUsed: units,
  });
  if (!ok) {
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Context) {
  const { code } = await params;
  await releaseBankStockReservation(code);
  return NextResponse.json({ ok: true });
}