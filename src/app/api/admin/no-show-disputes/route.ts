import { isAdminAuthorized } from "@/server/auth/admin";
import { NextResponse } from "next/server";
import {
  listNoShowDisputes,
  resolveNoShowDispute,
} from "@/server/db";
import { getAdminSessionFromRequest, recordAdminAction } from "@/server/auth/admin";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  return isAdminAuthorized(request);
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const disputes = await listNoShowDisputes();
  return NextResponse.json({ disputes, count: disputes.length });
}

export async function POST(request: Request) {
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
  const action = String(body.action ?? "").trim().toUpperCase();
  if (!id) {
    return NextResponse.json({ error: "Missing id." }, { status: 400 });
  }
  if (action !== "RESOLVE" && action !== "REJECT") {
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }
  const ok = await resolveNoShowDispute(
    id,
    action === "RESOLVE" ? "RESOLVED" : "REJECTED",
  );
  const actor = getAdminSessionFromRequest(request) ?? "api";
  await recordAdminAction(actor, `no_show_dispute.${action.toLowerCase()}`, id);
  return NextResponse.json({ ok, action: action.toLowerCase(), id });
}