import { NextResponse } from "next/server";
import {
  claimRenewalReminders,
  markRenewalReminderSent,
  releaseRenewalReminder,
} from "@/server/db";
import { checkCronAuth } from "@/server/auth/cron";
import { logCronRun } from "@/server/cron-runs";
import { sendWhatsAppTemplate } from "@/features/whatsapp/client";
import { sendTelegramMessage } from "@/features/telegram/client";
import { telegramChatId } from "@/features/telegram/alerts";
import {
  buildRenewalParams,
  renewalMessage,
  renewalTemplateConfig,
} from "@/server/request-renewal";

/**
 * Pre-expiry sweep. Claims requests that end in the next two hours, sends the
 * requester a renew link, and records the reminder only after the transport
 * accepts it. A failed send releases the claim so the next sweep retries.
 *
 * WhatsApp business-initiated messages use an approved template. Telegram
 * needs no template, so a Telegram requester still gets a plain message when
 * the WhatsApp template is not configured.
 *
 * GitHub Actions calls this endpoint every five minutes. The schedule does not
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

  const template = renewalTemplateConfig();
  const telegramReady = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
  if (!template.configured && !telegramReady) {
    await logCronRun("renew-reminders", "SUCCESS", {
      skipped: "not-configured",
    });
    return NextResponse.json(
      {
        ok: true,
        skipped:
          "No approved renewal template and no Telegram token; no reminders were claimed.",
        ranAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const origin = siteOrigin(request);
    const reminders = await claimRenewalReminders(50, Date.now(), {
      whatsapp: template.configured,
      telegram: telegramReady,
    });
    let sent = 0;
    let failed = 0;

    for (const reminder of reminders) {
      const minutesLeft = Math.max(
        1,
        Math.round((Date.parse(reminder.expiresAt) - Date.now()) / 60_000),
      );
      const left =
        minutesLeft >= 60
          ? `${Math.round(minutesLeft / 60)} hours`
          : `${minutesLeft} minutes`;
      const renewUrl = `${origin}/r/${reminder.shortCode}/renew?token=${encodeURIComponent(reminder.token)}`;
      const chatId = telegramChatId(reminder.requesterWaId);

      let accepted = false;
      if (chatId !== null) {
        accepted = await sendTelegramMessage(
          chatId,
          renewalMessage(reminder.shortCode, left, renewUrl),
        ).catch(() => false);
      } else if (template.configured) {
        const to = reminder.requesterWaId ?? reminder.contactPhone;
        if (to) {
          const result = await sendWhatsAppTemplate(
            to,
            template.template as string,
            template.language,
            buildRenewalParams(reminder.shortCode, left, renewUrl),
          ).catch(() => ({ ok: false, messageId: null }));
          accepted = result.ok;
        }
      }

      if (accepted) {
        await markRenewalReminderSent(reminder.id, reminder.token);
        sent += 1;
      } else {
        failed += 1;
        await releaseRenewalReminder(reminder.id, reminder.token);
      }
    }

    console.info(
      `[ragatlive] cron renew-reminders: ${reminders.length} claimed, ${sent} sent, ${failed} failed`,
    );
    await logCronRun("renew-reminders", "SUCCESS", {
      claimed: reminders.length,
      sent,
      failed,
    });
    return NextResponse.json(
      {
        ok: true,
        claimed: reminders.length,
        sent,
        failed,
        ranAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "[ragatlive] cron renew-reminders failed",
      (error as Error).message,
    );
    await logCronRun("renew-reminders", "FAILED", {
      error: (error as Error).message,
    });
    return NextResponse.json(
      { ok: false, error: "Renewal reminder sweep failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;
