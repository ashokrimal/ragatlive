import {
  listEscalationCandidates,
  listMatchingBloodBankStock,
  markRequestEscalated,
  recordBloodBankFallback,
} from "@/server/db";
import { dispatchDonorAlerts } from "@/server/alerts";
import { sendWhatsAppText } from "@/features/whatsapp/client";
import { sendTelegramMessage } from "@/features/telegram/client";
import { telegramChatId } from "@/features/telegram/alerts";
import { sendDiscordMessage } from "@/features/discord/alerts";
import { isSmsConfigured, sendSms } from "@/server/sms";
import type { BloodRequest } from "@/shared/types";

export interface EscalationResult {
  checked: number;
  requesterNotified: number;
  coordinatorNotified: number;
  widenedNotified: number;
}

function escalationOrigin(): string {
  return (
    (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

/**
 * Tell the requester through the channel they used. A phone requester tries
 * WhatsApp first, then SMS when Twilio is configured.
 */
async function notifyRequester(
  request: BloodRequest,
  text: string,
): Promise<boolean> {
  const to = request.requesterWaId ?? request.contactPhone;
  if (!to || to === "purged") return false;

  if (to.startsWith("tg:")) {
    const chatId = telegramChatId(to);
    if (chatId === null) return false;
    return sendTelegramMessage(chatId, text).catch(() => false);
  }
  if (to.startsWith("dc:")) {
    return sendDiscordMessage(to.slice(3), text).catch(() => false);
  }
  if (/^\+?\d{10,}$/.test(to)) {
    const whatsapp = await sendWhatsAppText(to, text).catch(() => false);
    if (whatsapp) return true;
    if (isSmsConfigured()) {
      const sms = await sendSms(to, text).catch(() => ({ ok: false }));
      return sms.ok;
    }
  }
  return false;
}

/**
 * Escalate active requests that have had no donor offer after the urgency
 * time limit. Each request is marked first, so repeated cron runs never
 * send the same message twice. Escalation widens donor alerts to compatible
 * donors outside the original district and tells the requester.
 */
export async function escalateUnansweredRequests(): Promise<EscalationResult> {
  const candidates = await listEscalationCandidates();
  const origin = escalationOrigin();
  let requesterNotified = 0;
  let coordinatorNotified = 0;
  let widenedNotified = 0;

  for (const request of candidates) {
    const claimed = await markRequestEscalated(request.id);
    if (!claimed) continue;

    const widened = await dispatchDonorAlerts(request, origin, {
      widen: true,
    }).catch(() => null);
    if (widened) {
      widenedNotified +=
        widened.sent +
        widened.telegramSent +
        widened.discordSent +
        widened.smsFallbackSent;
    }

    const bankStock = await listMatchingBloodBankStock({
      district: request.district,
      bloodGroup: request.bloodGroup,
    }).catch(() => []);
    const seenBankGroups = new Set<string>();
    for (const stock of bankStock) {
      const key = `${stock.bankId}:${stock.bloodGroup}`;
      if (seenBankGroups.has(key)) continue;
      seenBankGroups.add(key);
      await recordBloodBankFallback(stock.bankId, stock.bloodGroup).catch(
        () => undefined,
      );
    }
    const bankLine =
      bankStock.length > 0
        ? ` Matching blood bank stock: ${bankStock
            .slice(0, 3)
            .map(
              (s) =>
                `${s.bankName} (${s.bloodGroup}, ${s.unitsAvailable} units) ${s.phone}`,
            )
            .join("; ")}.`
        : "";
    const text = `No donor has offered for your blood request ${request.shortCode} yet. We widened alerts to compatible donors outside your district.${bankLine} Please call your blood bank or coordinator, and share the request link again: ${origin}/r/${request.shortCode}`;
    if (await notifyRequester(request, text)) requesterNotified += 1;

    const webhook =
      process.env.COORDINATOR_WEBHOOK_URL?.trim() ||
      process.env.SLACK_WEBHOOK_URL?.trim();
    if (webhook) {
      try {
        const response = await fetch(webhook, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            text: `RagatLive escalation: request ${request.shortCode}, ${request.bloodGroup} blood, district ${request.district}, no donor offer yet.`,
          }),
        });
        if (response.ok) coordinatorNotified += 1;
      } catch {
        // Keep the sweep running; the request is already marked escalated.
      }
    }
  }

  return {
    checked: candidates.length,
    requesterNotified,
    coordinatorNotified,
    widenedNotified,
  };
}
