/**
 * Voice (IVR) transport. Reuses the Twilio credentials already used for SMS.
 * A call reads the request aloud and captures a yes/no via the keypad.
 */
export interface VoiceResult {
  ok: boolean;
  error?: string;
}

const TWILIO_TIMEOUT_MS = 10_000;

export function isVoiceConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_FROM_NUMBER?.trim(),
  );
}

export async function sendVoiceCall(
  phone: string,
  twimlUrl: string,
): Promise<VoiceResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  if (!sid || !token || !from) {
    return {
      ok: false,
      error:
        "Voice is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM_NUMBER.",
    };
  }

  try {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Calls.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ To: phone, From: from, Url: twimlUrl }),
        signal: AbortSignal.timeout(TWILIO_TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      console.error("[voice:twilio] call failed", response.status);
      return { ok: false, error: `Voice provider returned ${response.status}.` };
    }
    return { ok: true };
  } catch (error) {
    console.error("[voice:twilio] call error", (error as Error).name);
    return { ok: false, error: "Could not reach the voice provider." };
  }
}