import crypto from "node:crypto";

/** Constant-time check of a submitted close token against a stored hash. */
export function closeTokenMatches(stored: string, provided: string): boolean {
  const providedHash = provided
    ? crypto.createHash("sha256").update(provided).digest("hex")
    : "";
  return (
    stored.length > 0 &&
    providedHash.length === stored.length &&
    crypto.timingSafeEqual(
      Buffer.from(providedHash, "hex"),
      Buffer.from(stored, "hex"),
    )
  );
}
