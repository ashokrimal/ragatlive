import { NextResponse } from "next/server";
import { retryFailedDonorAlerts } from "@/server/alerts";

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
    const result = await retryFailedDonorAlerts();
    console.info(
      `[ragatlive] retry alerts: ${result.attempted} attempted, ${result.sent} sent, ${result.failed} failed`,
    );
    return NextResponse.json(
      { ok: true, ...result, ranAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[ragatlive] retry alerts failed", (error as Error).message);
    return NextResponse.json(
      { ok: false, error: "Retry failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;