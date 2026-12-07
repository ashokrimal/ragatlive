import { createHmac, timingSafeEqual } from "node:crypto";

/** Meta signs every webhook POST with the app secret (X-Hub-Signature-256). */
export const SIGNATURE_HEADER = "x-hub-signature-256";

/**
 * Compare Meta's `sha256=<hex>` header with an HMAC of the raw request body.
 *
 * The signature covers exactly the bytes that were sent, so callers must pass
 * the raw body, not a re-serialised object. The comparison is constant time,
 * and a header with the wrong scheme, length or alphabet is rejected before any
 * bytes are trusted.
 */
export function verifyMetaSignature(
  rawBody: string,
  header: string | null | undefined,
  appSecret: string,
): boolean {
  if (!header || !appSecret) return false;

  const [scheme, hex] = header.trim().split("=");
  if (scheme !== "sha256" || !hex || !/^[0-9a-f]+$/i.test(hex)) return false;

  const expected = createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest();
  const given = Buffer.from(hex, "hex");
  if (given.length !== expected.length) return false;

  return timingSafeEqual(given, expected);
}
