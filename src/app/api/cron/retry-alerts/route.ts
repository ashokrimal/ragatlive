import { NextResponse } from "next/server";
import { retryFailedDonorAlerts } from "@/server/alerts";
import { checkCronAuth } from "@/server/auth/cron";
import { logCronRun } from "@/server/cron-runs";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = checkCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const result = await retryFailedDonorAlerts();
    console.info(
      `[ragatlive] retry alerts: ${result.attempted} attempted, ${result.sent} sent, ${result.failed} failed`,
    );
    await logCronRun("retry-alerts", "SUCCESS", result);
    return NextResponse.json(
      { ok: true, ...result, ranAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[ragatlive] retry alerts failed", (error as Error).message);
    await logCronRun("retry-alerts", "FAILED", {
      error: (error as Error).message,
    });
    return NextResponse.json(
      { ok: false, error: "Retry failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;