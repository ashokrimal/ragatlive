import { sendWhatsAppText } from "@/features/whatsapp/client";
import type { BloodRequest } from "@/shared/types";

const STATUS_MESSAGES: Record<string, (code: string) => string> = {
  FULFILLED: (code) =>
    `Your blood request ${code} has been marked fulfilled. Thank you. Contact details are now hidden for privacy.`,
  EXPIRED: (code) =>
    `Your blood request ${code} has expired and its contact details have been removed.`,
  CANCELLED: (code) =>
    `Your blood request ${code} has been cancelled and its contact details have been removed.`,
};

export async function notifyRequesterStatusChange(
  request: BloodRequest | null,
  status: string,
): Promise<void> {
  if (!request || request.status !== "ACTIVE") return;
  const message = STATUS_MESSAGES[status]?.(request.shortCode);
  if (!message) return;
  const phone = request.contactPhone;
  if (!phone || phone === "purged") return;
  try {
    await sendWhatsAppText(phone, message);
  } catch {
    // Best-effort: never fail the status change because of a notification.
  }
}