import { NextResponse } from "next/server";
import { checkCronAuth } from "@/server/auth/cron";
import { runDemandForecastJob } from "@/server/alerts/predictive";
import { logCronRun } from "@/server/cron-runs";

/**
 * Weekly predictive sweep. Forecasts next week's demand by district and
 * blood group from historical requests, stores the snapshot, and
 * pre-alerts opted-in donors in spiking cells ("high demand expected this
 * week"). Frequency caps live in the alert service, so running this twice
 * in a week does not message anyone twice. Scheduled weekly in
 * `vercel.json`.
 */
export const dynamic = "force-dynamic";

function siteOrigin(request: Request): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") ||
    new URL(request.url).origin
  );
}

export async function GET(request: Request) {
  const auth = checkCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const result = await runDemandForecastJob(siteOrigin(request));
    console.info(
      `[ragatlive] cron predictive-alerts: ${result.forecasts} cells forecast, ${result.spikes} spike(s), ${result.sent} sent, ${result.failed} failed`,
    );
    await logCronRun("predictive-alerts", "SUCCESS", {
      forecasts: result.forecasts,
      spikes: result.spikes,
      sent: result.sent,
      failed: result.failed,
    });
    return NextResponse.json(
      {
        ok: true,
        forecasts: result.forecasts,
        spikes: result.spikes,
        candidates: result.candidates,
        claimed: result.claimed,
        sent: result.sent,
        failed: result.failed,
        metrics: result.metrics,
        generatedAt: result.generatedAt,
        ranAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "[ragatlive] cron predictive-alerts failed",
      (error as Error).message,
    );
    await logCronRun("predictive-alerts", "FAILED", {
      error: (error as Error).message,
    });
    return NextResponse.json(
      { ok: false, error: "Predictive alert sweep failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;
