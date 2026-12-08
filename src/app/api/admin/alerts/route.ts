import { NextResponse } from "next/server";
import { getAlertDeliverySummary, listFailedDonorAlerts } from "@/server/db";
import { alertConfig } from "@/server/alerts";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const alerts = await listFailedDonorAlerts(100);
  const summary = await getAlertDeliverySummary().catch(() => null);
  return NextResponse.json(
    {
      config: alertConfig(),
      summary,
      failed: alerts,
      count: alerts.length,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}