import { NextResponse } from "next/server";
import { getAlertDeliverySummary, listFailedDonorAlerts } from "@/server/db";
import { alertConfig } from "@/server/alerts";
import { bearerMatches } from "@/server/auth/cron";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return bearerMatches(request.headers.get("authorization"), secret);
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const url = new URL(request.url);
  const channelParam = url.searchParams.get("channel");
  const channel =
    channelParam === "WHATSAPP" ||
    channelParam === "TELEGRAM" ||
    channelParam === "DISCORD"
      ? channelParam
      : undefined;
  const stateParam = url.searchParams.get("state");
  const state =
    stateParam === "failed" || stateParam === "retryable" ? stateParam : "all";
  const alerts = await listFailedDonorAlerts(100, {
    channel,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
    state,
  });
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