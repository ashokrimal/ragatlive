import crypto from "node:crypto";
import { suppressDonorEmail } from "@/server/db";

export const EMAIL_WEBHOOK_SECRET_VAR = "RESEND_WEBHOOK_SECRET";

export interface ResendWebhookHeaders {
  id: string | null;
  timestamp: string | null;
  signature: string | null;
}

export function resendWebhookConfigured(): boolean {
  return Boolean(process.env[EMAIL_WEBHOOK_SECRET_VAR]?.trim());
}

function signingKey(secret: string): Buffer {
  const trimmed = secret.trim();
  const raw = trimmed.startsWith("whsec_") ? trimmed.slice(6) : trimmed;
  return Buffer.from(raw, "base64");
}

/**
 * Verify a Resend (Svix) webhook signature. Returns false when the secret is
 * missing or the signature does not match the raw request body.
 */
export function verifyResendWebhook(
  payload: string,
  headers: ResendWebhookHeaders,
  secret: string | undefined = process.env[EMAIL_WEBHOOK_SECRET_VAR],
): boolean {
  if (!secret?.trim() || !headers.id || !headers.timestamp || !headers.signature) {
    return false;
  }
  const timestamp = Number(headers.timestamp);
  if (!Number.isFinite(timestamp)) return false;
  // Reject events older than 5 minutes to stop replay.
  if (Math.abs(Date.now() / 1000 - timestamp) > 300) return false;

  const signedContent = `${headers.id}.${headers.timestamp}.${payload}`;
  const expected = crypto
    .createHmac("sha256", signingKey(secret))
    .update(signedContent)
    .digest("base64");

  const expectedBuf = Buffer.from(expected, "utf8");
  for (const part of headers.signature.split(" ")) {
    const [version, signature] = part.split(",");
    if (version !== "v1" || !signature) continue;
    const given = Buffer.from(signature, "utf8");
    if (
      given.length === expectedBuf.length &&
      crypto.timingSafeEqual(given, expectedBuf)
    ) {
      return true;
    }
  }
  return false;
}

export interface ResendWebhookEvent {
  type?: string;
  data?: {
    email_id?: string;
    to?: string[] | string;
    bounce_type?: string;
  };
}

/**
 * Handle bounce and complaint events. A hard bounce or complaint turns email
 * off for that address so the donor is not mailed again.
 */
export async function handleResendWebhookEvent(
  event: ResendWebhookEvent,
): Promise<{ handled: boolean; suppressed: number }> {
  const type = event.type ?? "";
  const isHardBounce =
    type === "email.bounced" && event.data?.bounce_type !== "soft";
  const isComplaint = type === "email.complained";
  if (!isHardBounce && !isComplaint) return { handled: false, suppressed: 0 };

  const recipients = Array.isArray(event.data?.to)
    ? event.data.to
    : typeof event.data?.to === "string"
      ? [event.data.to]
      : [];
  const reason = isComplaint ? "complaint" : "hard_bounce";
  let suppressed = 0;
  for (const email of recipients) {
    if (!email.includes("@")) continue;
    suppressed += await suppressDonorEmail(email, reason).catch(() => 0);
  }
  return { handled: true, suppressed };
}