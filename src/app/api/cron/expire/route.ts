import { NextResponse } from "next/server";
import { expireStale } from "@/server/db";
import { sendWhatsAppText } from "@/features/whatsapp/client";

/**
 * 24-hour expiry sweep, scheduled by `vercel.json` (daily on Vercel's Hobby
 * plan). Every read also expires due requests, so the board is never stale even
 * if the cron does not run; this endpoint is the belt-and-braces sweep for
 * traffic-free periods.
 *
 * Requesters are notified on WhatsApp when their request lapses, so the family
 * is not left wondering whether anyone is still calling.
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
    let notified = 0;
    for (const item of expired) {
      const to = item.requesterWaId ?? item.contactPhone;
      if (!to) continue;
      const ok = await sendWhatsAppText(
        to,
        `Your blood request ${item.shortCode} has expired after 24 hours and is now closed. Post a fresh request if blood is still needed: ${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/request`,
      );
      if (ok) notified += 1;
    }
    console.info(
      `[ragatlive] cron expire: ${expired.length} request(s) expired, ${notified} notified`,
    );
    return NextResponse.json(
      {
        ok: true,
        expired: expired.length,
        notified,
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