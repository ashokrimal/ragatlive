import { listEscalationCandidates, markRequestEscalated } from "@/server/db";
import { sendWhatsAppText } from "@/features/whatsapp/client";

export interface EscalationResult {
  checked: number;
  requesterNotified: number;
  coordinatorNotified: number;
}

/**
 * Escalate active requests that have had no donor offer after the urgency
 * time limit. Each request is marked first, so repeated cron runs never
 * send the same message twice.
 */
export async function escalateUnansweredRequests(): Promise<EscalationResult> {
  const candidates = await listEscalationCandidates();
  let requesterNotified = 0;
  let coordinatorNotified = 0;

  for (const request of candidates) {
    const claimed = await markRequestEscalated(request.id);
    if (!claimed) continue;

    const to = request.requesterWaId ?? request.contactPhone;
    if (to && to !== "purged") {
      const ok = await sendWhatsAppText(
        to,
        `No donor has offered for your blood request ${request.shortCode} yet. Please call your blood bank or coordinator, and share the request link again: ${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/r/${request.shortCode}`,
      );
      if (ok) requesterNotified += 1;
    }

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
  };
}