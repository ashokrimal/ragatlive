/**
 * Minimal SMS abstraction. In production, set SMS_PROVIDER (e.g. "twilio") and
 * the provider's credentials; otherwise OTPs are logged to the server console so
 * development and tests can proceed without a gateway.
 */
export interface SmsResult {
  ok: boolean;
  error?: string;
}

export async function sendSms(phone: string, message: string): Promise<SmsResult> {
  const provider = process.env.SMS_PROVIDER?.trim().toLowerCase();
  if (!provider) {
    // Dev/test mode: never fail, just log. The OTP is recoverable from logs.
    console.log(`[sms:dev] to=${phone} message=${message}`);
    return { ok: true };
  }
  // Placeholder for real providers. Add branches as providers are wired up.
  return { ok: false, error: `sms provider not implemented: ${provider}` };
}
