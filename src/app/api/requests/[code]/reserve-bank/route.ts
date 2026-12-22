import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getRequestByCode, releaseBankStockReservation, reserveBankStock } from "@/server/db";

type Context = { params: Promise<{ code: string }> };

export const dynamic = "force-dynamic";

function closeTokenMatches(stored: string, provided: string): boolean {
  const providedHash = provided
    ? crypto.createHash("sha256").update(provided).digest("hex")
    : "";
  return (
    stored.length > 0 &&
    providedHash.length === stored.length &&
    crypto.timingSafeEqual(
      Buffer.from(providedHash, "hex"),
      Buffer.from(stored, "hex"),
    )
  );
}

export async function POST(request: Request, { params }: Context) {
  const { code } = await params;
  let body: { bankId?: string; bloodGroup?: string; units?: number; closeToken?: string } = {};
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
  const provided = String(body.closeToken ?? "").trim();
  if (!closeTokenMatches(found.closeTokenHash ?? "", provided)) {
    return NextResponse.json(
      { ok: false, error: "invalid_close_token" },
      { status: 403 },
    );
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

export async function DELETE(request: Request, { params }: Context) {
  const { code } = await params;
  const found = await getRequestByCode(code);
  if (!found) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }
  const provided = (
    new URL(request.url).searchParams.get("closeToken") ?? ""
  ).trim();
  if (!closeTokenMatches(found.closeTokenHash ?? "", provided)) {
    return NextResponse.json(
      { ok: false, error: "invalid_close_token" },
      { status: 403 },
    );
  }
  await releaseBankStockReservation(code);
  return NextResponse.json({ ok: true });
}
