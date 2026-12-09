import { createPublicKey, verify } from "node:crypto";

/**
 * Discord signs every interaction with its application's Ed25519 key. The
 * signed message is the timestamp header followed by the exact raw body, and a
 * request that fails this check is not from Discord.
 */

export const DISCORD_SIGNATURE_HEADER = "x-signature-ed25519";
export const DISCORD_TIMESTAMP_HEADER = "x-signature-timestamp";

/** DER prefix of an Ed25519 SubjectPublicKeyInfo; only the 32-byte key follows. */
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

export function discordPublicKey(hex: string | null | undefined) {
  const clean = hex?.trim();
  if (!clean || !/^[0-9a-f]{64}$/i.test(clean)) return null;
  try {
    return createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(clean, "hex")]),
      format: "der",
      type: "spki",
    });
  } catch {
    return null;
  }
}

export function verifyDiscordSignature(
  rawBody: string,
  signature: string | null | undefined,
  timestamp: string | null | undefined,
  publicKeyHex: string | null | undefined,
): boolean {
  if (!signature || !timestamp || !publicKeyHex) return false
  const key = discordPublicKey(publicKeyHex);
  if (!key) return false;
  try {
    return verify(
      null,
      Buffer.from(`${timestamp}${rawBody}`, "utf8"),
      key,
      Buffer.from(signature, "hex"),
    );
  } catch {
    return false;
  }
}

/** Reject a replay older than five minutes, as Discord recommends. */
export function timestampIsFresh(
  timestamp: string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!timestamp) return false;
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds)) return false;
  return Math.abs(now / 1000 - seconds) <= 300;
}
