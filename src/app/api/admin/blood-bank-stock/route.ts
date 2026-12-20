import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/server/auth/admin";
import {
  listApprovedBloodBanks,
  listBloodBankStock,
  recordBloodBankFallback,
  recordBloodBankFulfillment,
  upsertBloodBankStock,
} from "@/server/db";
import { isBloodGroup } from "@/shared/utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const [banks, stock] = await Promise.all([
    listApprovedBloodBanks(),
    listBloodBankStock(),
  ]);
  return NextResponse.json({ banks, stock });
}

export async function POST(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const bankId = String(body.bankId ?? "").trim();
  if (!bankId) {
    return NextResponse.json({ error: "Missing bankId." }, { status: 400 });
  }
  const bloodGroup = String(body.bloodGroup ?? "").trim();
  const action = String(body.action ?? "").trim().toUpperCase();
  if (action === "FULFILLED" || action === "FALLBACK") {
    if (!isBloodGroup(bloodGroup)) {
      return NextResponse.json(
        { error: "Choose a valid blood group." },
        { status: 400 },
      );
    }
    if (action === "FULFILLED") {
      await recordBloodBankFulfillment(bankId, bloodGroup);
    } else {
      await recordBloodBankFallback(bankId, bloodGroup);
    }
    return NextResponse.json({ ok: true });
  }
  const unitsAvailable = Number(body.unitsAvailable ?? 0);
  if (!isBloodGroup(bloodGroup)) {
    return NextResponse.json({ error: "Choose a valid blood group." }, { status: 400 });
  }
  if (!Number.isFinite(unitsAvailable) || unitsAvailable < 0) {
    return NextResponse.json(
      { error: "Units must be zero or more." },
      { status: 400 },
    );
  }
  const source =
    typeof body.source === "string" && body.source.trim()
      ? body.source.trim().slice(0, 120)
      : null;
  await upsertBloodBankStock({
    bankId,
    bloodGroup,
    unitsAvailable,
    source,
  });
  return NextResponse.json({ ok: true });
}