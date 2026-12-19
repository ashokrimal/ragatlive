import { NextResponse } from "next/server";
import { checkCronAuth } from "@/server/auth/cron";
import { logCronRun } from "@/server/cron-runs";
import { runWeeklyImpactCron } from "@/server/weekly-impact";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = checkCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const result = await runWeeklyImpactCron();
    return NextResponse.json(
      { ok: true, ...result, ranAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[ragatlive] weekly impact failed", (error as Error).message);
    await logCronRun("weekly-impact", "FAILED", {
      error: (error as Error).message,
    });
    return NextResponse.json(
      { ok: false, error: "Weekly impact report failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;
