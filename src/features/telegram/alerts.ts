import type { DonorAlertChannel } from "@/shared/types";
import { sendTelegramMessage } from "./client";

/**
 * Telegram donor alerts.
 *
 * WhatsApp business-initiated messages must use a pre-approved template; a
 * bot that the donor already messaged has no such restriction, which is why a
 * Telegram alert can be plain text with an explicit YES/NO reply.
 */

/** `tg:123456` → 123456. Null for a phone-based donor. */
export function telegramChatId(waId: string | null | undefined): number | null {
  if (!waId) return null;
  const match = /^tg:(\d+)$/.exec(waId.trim());
  return match ? Number(match[1]) : null;
}

export function donorChannel(waId: string | null | undefined): DonorAlertChannel {
  return telegramChatId(waId) === null ? "WHATSAPP" : "TELEGRAM";
}

/** The fields an alert needs; a full BloodRequest satisfies this. */
export interface AlertableRequest {
  bloodGroup: string;
  component?: string;
  unitsNeeded: number;
  hospitalName: string;
  city: string;
  district?: string;
  shortCode: string;
  urgency?: string;
}

export function telegramAlertText(
  request: AlertableRequest,
  origin: string,
): string {
  const units = `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""}`;
  const place = request.district
    ? `${request.hospitalName}, ${request.city} (${request.district})`
    : `${request.hospitalName}, ${request.city}`;

  const component =
    request.component === "PLATELETS" || request.component === "PLASMA"
      ? request.component.toLowerCase()
      : null;
  const need = component ? `${units} of ${component} needed` : `${units} needed`;
  const lines = [`🩸 *${request.bloodGroup} · ${need}*`, place];
  if (request.urgency === "CRITICAL") {
    lines.push("Critical — needed as soon as possible.");
  }
  lines.push(
    "",
    `Live page: ${origin}/r/${request.shortCode}`,
    "Reply *YES* to offer to donate, *NO* to skip this one, or *PAUSE* to stop alerts.",
  );
  return lines.join("\n");
}

/**
 * Send one alert. Returns false for a phone-based donor (nothing to send) and
 * when Telegram rejects it, so the caller records the same FAILED row it would
 * for a WhatsApp rejection and the retry job can pick it up.
 */
export async function sendTelegramAlert(
  waId: string | null | undefined,
  request: AlertableRequest,
  origin: string,
): Promise<boolean> {
  const chatId = telegramChatId(waId);
  if (chatId === null) return false;
  return sendTelegramMessage(chatId, telegramAlertText(request, origin));
}

export interface DonorOfferedAlert {
  shortCode: string;
  bloodGroup: string;
  hospitalName: string;
  city: string;
}

/**
 * One message body for both transports when a donor offers to donate. The
 * WhatsApp and Telegram paths share this so the two cannot drift.
 */
export function donorOfferedText(
  alert: DonorOfferedAlert,
  donorBlood: string | null | undefined,
  relayCode: string,
): string {
  const blood = donorBlood?.trim() || "";
  return [
    `🩸 Good news for ${alert.shortCode}!`,
    `A donor has offered to donate ${blood ? `(${blood}) ` : ""}for your ${alert.bloodGroup} request at ${alert.hospitalName}, ${alert.city}.`,
    `Coordinate via RagatLive (relay ${relayCode}): reply RELAY ${relayCode} <your message> to message the donor.`,
    "Donor and requester numbers stay private. Reply *DONE* the moment blood is arranged.",
  ].join("\n");
}

