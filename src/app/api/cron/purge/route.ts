import { NextResponse } from "next/server";

import { purgeExpiredData } from "@/server/db";
import { checkCronAuth } from "@/server/auth/cron";
import { logCronRun } from "@/server/cron-runs";

export const dynamic = "force-dynamic";

/**
 * Retention sweep. Vercel Cron calls this daily; it removes personal fields
 * that RagatLive no longer needs (see `src/server/retention.ts`).
 */
export async function GET(request: Request) {
  const auth = checkCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const result = await purgeExpiredData();
    console.info(
      `[ragatlive] retention purge: ${result.scrubbedRequests} request(s) scrubbed, ${result.deletedDonors} donor(s) removed`,
    );
    await logCronRun("purge", "SUCCESS", { ...result });
    return NextResponse.json(
      { ok: true, ...result, ranAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[ragatlive] retention purge failed", (error as Error).message);
    await logCronRun("purge", "FAILED", { error: (error as Error).message });
    return NextResponse.json(
      { ok: false, error: "Retention sweep failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;
