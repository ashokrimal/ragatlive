import { NextResponse } from "next/server";
import { claimRenewalReminders } from "@/server/db";
import { checkCronAuth } from "@/server/auth/cron";
import { sendWhatsAppText } from "@/features/whatsapp/client";

/**
 * Pre-expiry sweep. Claims requests that end in the next two hours, then sends
 * each requester one WhatsApp message with a one-time renew link. The claim is
 * atomic, so two cron runs cannot remind the same request twice.
 *
 * GitHub Actions calls this endpoint every 15 minutes. The schedule does not
 * depend on the Vercel cron plan, so every request can be covered.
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

  if (!process.env.WHATSAPP_ACCESS_TOKEN?.trim() || !process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()) {
    return NextResponse.json(
      {
        ok: true,
        skipped: "WhatsApp is not configured; no reminders were claimed.",
        ranAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const origin = siteOrigin(request);
    const reminders = await claimRenewalReminders();
    let sent = 0;

    for (const reminder of reminders) {
      const to = reminder.requesterWaId ?? reminder.contactPhone;
      if (!to) continue;
      const minutesLeft = Math.max(
        1,
        Math.round((Date.parse(reminder.expiresAt) - Date.now()) / 60_000),
      );
      const left =
        minutesLeft >= 60
          ? `${Math.round(minutesLeft / 60)} hours`
          : `${minutesLeft} minutes`;
      const renewUrl = `${origin}/r/${reminder.shortCode}/renew?token=${encodeURIComponent(reminder.token)}`;
      const ok = await sendWhatsAppText(
        to,
        `Your blood request ${reminder.shortCode} expires in about ${left}. If blood is still needed, renew it for 24 hours here: ${renewUrl}\n\nIf blood is arranged, reply DONE to close it.`,
      );
      if (ok) sent += 1;
    }

    console.info(
      `[ragatlive] cron renew-reminders: ${reminders.length} claimed, ${sent} sent`,
    );
    return NextResponse.json(
      {
        ok: true,
        claimed: reminders.length,
        sent,
        ranAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "[ragatlive] cron renew-reminders failed",
      (error as Error).message,
    );
    return NextResponse.json(
      { ok: false, error: "Renewal reminder sweep failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;
