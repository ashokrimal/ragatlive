import { timingSafeEqual } from "node:crypto";

/**
 * Telegram echoes the `secret_token` given to `setWebhook` on every delivery.
 * Without this header the request is not from Telegram, so the route rejects it
 * before parsing or acting on anything.
 */
export const TELEGRAM_SECRET_HEADER = "x-telegram-bot-api-secret-token";

export function verifyTelegramSecret(
  header: string | null | undefined,
  secret: string | null | undefined,
): boolean {
  if (!header || !secret) return false;

  const given = Buffer.from(header.trim(), "utf8");
  const expected = Buffer.from(secret.trim(), "utf8");
  if (given.length !== expected.length) return false;

  return timingSafeEqual(given, expected);
}
