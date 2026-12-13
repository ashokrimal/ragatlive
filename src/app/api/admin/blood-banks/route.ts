import { NextResponse } from "next/server";

import {
  approveBloodBank,
  listApprovedBloodBanks,
  listPendingBloodBanks,
} from "@/server/db";
import { bearerMatches } from "@/server/auth/cron";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return bearerMatches(request.headers.get("authorization"), secret);
}

/** Queue of community entries. Nothing is public until PATCH approves it. */
export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const [pending, approved] = await Promise.all([
    listPendingBloodBanks(),
    listApprovedBloodBanks(),
  ]);
  return NextResponse.json({ pending, approved });
}

export async function PATCH(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const id = String(body.id ?? "").trim();
  if (!id) {
    return NextResponse.json({ error: "Missing id." }, { status: 400 });
  }
  const approved = await approveBloodBank(id);
  if (!approved) {
    return NextResponse.json(
      { error: "No pending entry with that id." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true });
}
