import { isAdminAuthorized } from "@/server/auth/admin";
import { NextResponse } from "next/server";
import {
  cancelForAbuse,
  getRequestByCode,
  listAbuseReports,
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

  const reports = await listAbuseReports(undefined, 500);
  // Group by short code.
  const grouped = new Map<
    string,
    { shortCode: string; count: number; reasons: string[]; latest: string }
  >();
  for (const r of reports) {
    const key = r.shortCode.toUpperCase();
    const existing = grouped.get(key);
    if (existing) {
      existing.count += 1;
      if (!existing.reasons.includes(r.reason)) existing.reasons.push(r.reason);
      if (r.createdAt > existing.latest) existing.latest = r.createdAt;
    } else {
      grouped.set(key, {
        shortCode: r.shortCode,
        count: 1,
        reasons: [r.reason],
        latest: r.createdAt,
      });
    }
  }

  const items = await Promise.all(
    Array.from(grouped.values()).map(async (g) => {
      const req = await getRequestByCode(g.shortCode).catch(() => null);
      return {
        shortCode: g.shortCode,
        reportCount: g.count,
        reasons: g.reasons,
        latestReportAt: g.latest,
        requestStatus: req?.status ?? null,
        bloodGroup: req?.bloodGroup ?? null,
        district: req?.district ?? null,
        hospitalName: req?.hospitalName ?? null,
      };
    }),
  );

  // Highest report count first.
  items.sort((a, b) => b.reportCount - a.reportCount);

  return NextResponse.json({ items, count: items.length });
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
  const action = String(body.action ?? "").trim();
  const shortCode = String(body.shortCode ?? "").trim();
  if (!shortCode) {
    return NextResponse.json({ error: "Missing shortCode." }, { status: 400 });
  }

  if (action === "cancel") {
    const ok = await cancelForAbuse(shortCode);
    const actor = getAdminSessionFromRequest(request) ?? "api";
    await recordAdminAction(actor, "request.cancel_for_abuse", shortCode);
    return NextResponse.json({ ok, action: "cancel", shortCode });
  }
  if (action === "dismiss") {
    const actor = getAdminSessionFromRequest(request) ?? "api";
    await recordAdminAction(actor, "report.dismiss", shortCode);
    // No persistent dismiss state yet; just acknowledge.
    return NextResponse.json({ ok: true, action: "dismiss", shortCode });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
