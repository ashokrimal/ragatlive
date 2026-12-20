import { getAdminSessionFromRequest, isAdminAuthorized, recordAdminAction } from "@/server/auth/admin";
import { NextResponse } from "next/server";
import {
  approveSponsorReport,
  hideSponsorReport,
  listSponsorReports,
} from "@/server/db";
import { bearerMatches } from "@/server/auth/cron";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean | null {
  if (!process.env.REPORTS_SECRET?.trim() && !process.env.CRON_SECRET?.trim() && !process.env.ADMIN_SESSION_SECRET?.trim() && !process.env.ADMIN_EMAILS?.trim()) {
    return null;
  }
  return isAdminAuthorized(request);
}

/**
 * Queue of reported payments. Nothing reaches the supporter wall until PATCH
 * approves it. Returns 404 when no secret is set, so an unconfigured
 * deployment never exposes donor reports.
 */
export async function GET(request: Request) {
  const allowed = authorized(request);
  if (allowed === null) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!allowed) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const [pending, approved, hidden] = await Promise.all([
    listSponsorReports("PENDING"),
    listSponsorReports("APPROVED"),
    listSponsorReports("HIDDEN"),
  ]);
  return NextResponse.json(
    { pending, approved, hidden },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  const allowed = authorized(request);
  if (allowed === null) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!allowed) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const id = String(body.id ?? "").trim();
  const action = String(body.action ?? "").trim();
  if (!id) {
    return NextResponse.json({ error: "Missing id." }, { status: 400 });
  }

  if (action === "approve") {
    const ok = await approveSponsorReport(id);
    if (ok) {
      const actor = getAdminSessionFromRequest(request) ?? "api";
      await recordAdminAction(actor, "sponsor.approve", id);
    }
    return ok
      ? NextResponse.json({ ok: true, action })
      : NextResponse.json(
          { error: "No pending report with that id." },
          { status: 404 },
        );
  }
  if (action === "hide") {
    const ok = await hideSponsorReport(id);
    if (ok) {
      const actor = getAdminSessionFromRequest(request) ?? "api";
      await recordAdminAction(actor, "sponsor.hide", id);
    }
    return ok
      ? NextResponse.json({ ok: true, action })
      : NextResponse.json(
          { error: "No visible report with that id." },
          { status: 404 },
        );
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
