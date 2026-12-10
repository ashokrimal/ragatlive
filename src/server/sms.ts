/**
 * SMS abstraction. Without `SMS_PROVIDER` the code is logged so development and
 * tests run without a gateway. Set `SMS_PROVIDER=twilio` and the three Twilio
 * variables to send real messages. Twilio's trial credit works only for
 * verified destination numbers; upgrade the account for public traffic.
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

export async function sendSms(phone: string, message: string): Promise<SmsResult> {
  const provider = process.env.SMS_PROVIDER?.trim().toLowerCase();
  if (!provider) {
    // Dev/test mode: never fail, just log. The OTP is recoverable from logs.
    console.log(`[sms:dev] to=${phone} message=${message}`);
    return { ok: true };
  }
  if (provider === "twilio") return sendTwilio(phone, message);
  return { ok: false, error: `sms provider not implemented: ${provider}` };
}
