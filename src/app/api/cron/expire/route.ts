import { NextResponse } from "next/server";
import { expireStale } from "@/lib/db";

/**
 * 24-hour expiry sweep, scheduled by `vercel.json` (daily on Vercel's Hobby
 * plan). Every read also expires due requests, so the board is never stale even
 * if the cron does not run; this endpoint is the belt-and-braces sweep for
 * traffic-free periods.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  }

  try {
    const expired = await expireStale();
    console.info(`[ragatlive] cron expire: ${expired} request(s) expired`);
    return NextResponse.json(
      {
        ok: true,
        expired,
        ranAt: new Date().toISOString(),
        note: "ACTIVE requests older than 24h are marked EXPIRED and their numbers hidden.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "[ragatlive] cron expire failed",
      (error as Error).message,
    );
    return NextResponse.json(
      { ok: false, error: "Expiry sweep failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;
