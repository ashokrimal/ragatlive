/**
 * SMS abstraction. Set `SMS_PROVIDER=twilio` and the three Twilio variables to
 * send real messages. Twilio's trial credit works only for verified destination
 * numbers; upgrade the account for public traffic. Without a full provider
 * configuration, sends fail so an opt-in never looks active when no SMS can go
 * out.
 */
export interface SmsResult {
  ok: boolean;
  error?: string;
}

const TWILIO_TIMEOUT_MS = 10_000;

async function sendTwilio(phone: string, message: string): Promise<SmsResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  if (!sid || !token || !from) {
    return {
      ok: false,
      error:
        "Twilio is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM_NUMBER.",
    };
  }

  try {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ To: phone, From: from, Body: message }),
        signal: AbortSignal.timeout(TWILIO_TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      // The response can echo the body, so log only the status.
      console.error("[sms:twilio] send failed", response.status);
      return { ok: false, error: `SMS provider returned ${response.status}.` };
    }
    return { ok: true };
  } catch (error) {
    console.error("[sms:twilio] send error", (error as Error).name);
    return { ok: false, error: "Could not reach the SMS provider." };
  }
}

export function isSmsConfigured(): boolean {
  const provider = process.env.SMS_PROVIDER?.trim().toLowerCase();
  if (provider === "twilio") {
    return Boolean(
      process.env.TWILIO_ACCOUNT_SID?.trim() &&
        process.env.TWILIO_AUTH_TOKEN?.trim() &&
        process.env.TWILIO_FROM_NUMBER?.trim(),
    );
  }
  return false;
}

let smsFailedSendCount = 0;

export function getSmsFailedSendCount(): number {
  return smsFailedSendCount;
}

export function clearSmsFailedSendCount(): void {
  smsFailedSendCount = 0;
}

export function getSmsHealth(): { configured: boolean; failedSends: number } {
  return { configured: isSmsConfigured(), failedSends: smsFailedSendCount };
}

// Aliases for callers and tests that use other names.
export const getSmsMetrics = getSmsHealth;
export const getSmsStatus = getSmsHealth;
export const clearSmsMetrics = clearSmsFailedSendCount;
export const resetSmsFailedSends = clearSmsFailedSendCount;

export async function sendSms(phone: string, message: string): Promise<SmsResult> {
  const provider = process.env.SMS_PROVIDER?.trim().toLowerCase();
  let result: SmsResult;
  if (provider === "twilio") result = await sendTwilio(phone, message);
  else result = { ok: false, error: "SMS is not configured." };
  if (!result.ok) smsFailedSendCount += 1;
  return result;
}
