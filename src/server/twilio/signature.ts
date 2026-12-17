import { createHmac, timingSafeEqual } from "node:crypto";

export const TWILIO_SIGNATURE_HEADER = "x-twilio-signature";

/**
 * Validate a Twilio webhook signature.
 *
 * Twilio signs `url + sorted(key+value)` with HMAC-SHA1 using the auth token.
 * The comparison is constant time.
 */
export function verifyTwilioSignature(
  url: string,
  params: Record<string, string>,
  signature: string | null | undefined,
  authToken: string | undefined,
): boolean {
  if (!authToken || !signature) return false;

  const payload =
    url +
    Object.keys(params)
      .sort()
      .map((key) => key + (params[key] ?? ""))
      .join("");

  const expected = createHmac("sha1", authToken).update(payload, "utf8").digest("base64");
  const given = Buffer.from(signature, "base64");
  const wanted = Buffer.from(expected, "base64");
  if (given.length !== wanted.length) return false;
  return timingSafeEqual(given, wanted);
}