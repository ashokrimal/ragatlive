import { isSafeHttpUrl, maskEmail } from "@/shared/utils";

export const EMAIL_API_KEY_VAR = "RESEND_API_KEY";
export const EMAIL_FROM_VAR = "EMAIL_FROM";
export const EMAIL_ALERT_MAX_VAR = "DONOR_EMAIL_ALERT_MAX";
export const EMAIL_TEST_RECIPIENT_VAR = "EMAIL_TEST_RECIPIENT";
export const DEFAULT_EMAIL_ALERT_MAX = 25;

export interface EmailAlertConfig {
  configured: boolean;
  from: string | null;
  maxPerRequest: number;
  testRecipient: string | null;
}

export type EmailDeliveryMode = "off" | "test" | "live";

/**
 * How usable the email path is right now. Resend's shared test sender only
 * delivers to the account owner, so the form warns before a donor waits for a
 * code that cannot arrive.
 */
export function emailDeliveryMode(): EmailDeliveryMode {
  const { configured, from, testRecipient } = emailAlertConfig();
  if (!configured) return "off";
  if (testRecipient) return "test";
  return /resend\.dev/i.test(from ?? "") ? "test" : "live";
}

export interface EmailSendResult {
  ok: boolean;
  messageId: string | null;
  error?: string;
}

export function emailAlertConfig(): EmailAlertConfig {
  const apiKey = (process.env[EMAIL_API_KEY_VAR] ?? "").trim();
  const from = (process.env[EMAIL_FROM_VAR] ?? "").trim() || null;
  const configuredMax = Number(
    process.env[EMAIL_ALERT_MAX_VAR] ?? DEFAULT_EMAIL_ALERT_MAX,
  );
  const maxPerRequest =
    Number.isFinite(configuredMax) && configuredMax > 0
      ? Math.min(100, Math.round(configuredMax))
      : DEFAULT_EMAIL_ALERT_MAX;

  return {
    configured: Boolean(apiKey && from),
    from,
    maxPerRequest,
    testRecipient:
      (process.env[EMAIL_TEST_RECIPIENT_VAR] ?? "").trim() || null,
  };
}

/**
 * Send a six-digit sign-in code. The body holds only the code and the expiry,
 * never a phone number or other personal data.
 */
export async function sendOtpEmail(
  to: string,
  code: string,
): Promise<EmailSendResult> {
  return sendTransactionalEmail({
    to,
    subject: "Your RagatLive verification code",
    text: `Your RagatLive verification code is ${code}. It expires in 5 minutes. If you did not ask for it, ignore this email.`,
    html: `<p>Your RagatLive verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>The code expires in 5 minutes. If you did not ask for it, ignore this email.</p>`,
  });
}

/**
 * Send a transactional email via Resend REST API. Reads credentials solely
 * from server environment variables; never sends or records anything when
 * credentials are absent.
 */
export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl?: string;
}): Promise<EmailSendResult> {
  const apiKey = (process.env[EMAIL_API_KEY_VAR] ?? "").trim();
  const from = (process.env[EMAIL_FROM_VAR] ?? "").trim();
  if (!apiKey || !from) {
    console.info(
      "[ragatlive] Email credentials missing; alert not sent to",
      maskEmail(input.to) ?? "donor",
    );
    return {
      ok: false,
      messageId: null,
      error: "Email provider is not configured.",
    };
  }

  const safeUnsubscribe =
    input.unsubscribeUrl && isSafeHttpUrl(input.unsubscribeUrl)
      ? input.unsubscribeUrl
      : undefined;

  const testRecipient = (process.env[EMAIL_TEST_RECIPIENT_VAR] ?? "").trim();
  const recipient = testRecipient || input.to;
  const subjectBase = input.subject.replace(/[\r\n]+/g, " ").slice(0, 160);
  const subject = testRecipient ? `[TEST] ${subjectBase}` : subjectBase;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject,
        html: input.html,
        text: input.text,
        ...(safeUnsubscribe
          ? {
              headers: {
                "List-Unsubscribe": `<${safeUnsubscribe}>`,
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
              },
            }
          : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error(
        "[ragatlive] Email send failed",
        response.status,
        errorText.slice(0, 200),
      );
      return {
        ok: false,
        messageId: null,
        error: `Email API returned ${response.status}`,
      };
    }

    const payload = (await response.json().catch(() => null)) as {
      id?: string;
    } | null;
    return {
      ok: true,
      messageId: payload?.id ?? null,
    };
  } catch (error) {
    console.error("[ragatlive] Email send error", (error as Error).message);
    return {
      ok: false,
      messageId: null,
      error: (error as Error).message,
    };
  }
}
