import {
  getAdminSessionFromRequest,
  isAdminAuthorized,
  recordAdminAction,
} from "@/server/auth/admin";
import { NextResponse } from "next/server";
import {
  doneSupporterNameRequest,
  listSupporterNameRequests,
} from "@/server/db";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean | null {
  if (
    !process.env.REPORTS_SECRET?.trim() &&
    !process.env.CRON_SECRET?.trim() &&
    !process.env.ADMIN_SESSION_SECRET?.trim() &&
    !process.env.ADMIN_EMAILS?.trim()
  ) {
    return null;
  }
  return isAdminAuthorized(request);
}

/**
 * Queue of supporter name change or removal requests. Returns 404 when no
 * secret is set, so an unconfigured deployment never exposes these requests.
 */
export async function GET(request: Request) {
  const allowed = authorized(request);
  if (allowed === null) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!allowed) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const [pending, done] = await Promise.all([
    listSupporterNameRequests("PENDING"),
    listSupporterNameRequests("DONE"),
  ]);
  return NextResponse.json(
    { pending, done },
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
  if (action === "done") {
    const ok = await doneSupporterNameRequest(id);
    if (ok) {
      const actor = getAdminSessionFromRequest(request) ?? "api";
      await recordAdminAction(actor, "supporter_name_request.done", id);
    }
    return ok
      ? NextResponse.json({ ok: true, action })
      : NextResponse.json(
          { error: "No pending request with that id." },
          { status: 404 },
        );
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
