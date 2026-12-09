import { NextResponse } from "next/server";

import { deactivateStaleDonors } from "@/server/db";
import { checkCronAuth } from "@/server/auth/cron";
import { DONOR_FRESHNESS } from "@/server/donor-freshness";

export const dynamic = "force-dynamic";

/**
 * Donor freshness sweep. A donor who has not confirmed availability for a year
 * is switched off, so the directory and coverage counts do not include people
 * who may have moved or changed numbers. Alerts stop sooner, after
 * `DONOR_FRESHNESS.alertAfterDays`; registering, AVAILABLE and DONATED all
 * confirm the donor again.
 */
export async function GET(request: Request) {
  const auth = checkCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const deactivated = await deactivateStaleDonors();
    console.info(
      `[ragatlive] donor refresh: ${deactivated} stale donor(s) switched off`,
    );
    return NextResponse.json(
      {
        ok: true,
        deactivated,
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
    return NextResponse.json(
      { ok: false, error: "Donor refresh failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;
