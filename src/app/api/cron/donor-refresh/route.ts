import { NextResponse } from "next/server";

import { deactivateStaleDonors } from "@/server/db";
import { runDonorReengagement } from "@/server/alerts/reengagement";
import { checkCronAuth } from "@/server/auth/cron";
import { DONOR_FRESHNESS } from "@/server/donor-freshness";
import { logCronRun } from "@/server/cron-runs";

export const dynamic = "force-dynamic";

/**
 * Donor freshness sweep. A donor who has not confirmed availability for a year
 * is switched off, so the directory and coverage counts do not include people
 * who may have moved or changed numbers. Alerts stop sooner, after
 * `DONOR_FRESHNESS.alertAfterDays`; registering, AVAILABLE and DONATED all
 * confirm the donor again.
 *
 * Before deactivation, the same sweep sends at most one re-engagement reminder
 * to donors who have a long confirmation gap and are past the donation
 * cooldown. Paused alerts, quiet hours and the repeat cap are respected.
 */
export async function GET(request: Request) {
  const auth = checkCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") ||
      new URL(request.url).origin;
    const reengagement = await runDonorReengagement(origin);
    const deactivated = await deactivateStaleDonors();
    console.info(
      `[ragatlive] donor refresh: ${reengagement.sent} re-engagement reminder(s), ${reengagement.failed} failed, ${deactivated} stale donor(s) switched off`,
    );
    await logCronRun("donor-refresh", "SUCCESS", {
      deactivated,
      reengagementSent: reengagement.sent,
      reengagementFailed: reengagement.failed,
    });
    return NextResponse.json(
      {
        ok: true,
        deactivated,
        reengagement,
        policy: DONOR_FRESHNESS,
        ranAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "[ragatlive] donor refresh failed",
      (error as Error).message,
    );
    await logCronRun("donor-refresh", "FAILED", {
      error: (error as Error).message,
    });
    return NextResponse.json(
      { ok: false, error: "Donor refresh failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;
