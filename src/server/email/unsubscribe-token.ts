import crypto from "node:crypto";

type GlobalSigningState = {
  __ragatLiveEmailSigningSecret?: string;
};

function getSigningSecret(): string {
  const configured =
    process.env.ALERT_SIGNING_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim();
  if (configured) return configured;

  // In production, never fall back to an ephemeral in-memory secret: it would
  // be lost on restart and differ between instances, breaking every outstanding
  // opt-out link. Fail closed instead, like the other secret-gated routes.
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Email opt-out signing is not configured. Set ALERT_SIGNING_SECRET (or CRON_SECRET).",
    );
  }

  const g = globalThis as unknown as GlobalSigningState;
  g.__ragatLiveEmailSigningSecret ??= crypto.randomBytes(32).toString("hex");
  return g.__ragatLiveEmailSigningSecret;
}

interface OptOutPayload {
  p: string;
  e: string;
  exp: number;
}

const TOKEN_TTL_MS = 90 * 86_400_000;

function signRaw(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

/**
 * Create an HMAC-SHA256 signed token so email opt-out links cannot be forged
 * or used to unsubscribe arbitrary donors.
 */
export function signEmailOptOutToken(phone: string, email: string): string {
  const payload: OptOutPayload = {
    p: phone,
    e: email.trim().toLowerCase(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  return `${encoded}.${signRaw(encoded)}`;
}

export function verifyEmailOptOutToken(
  token: string,
): { phone: string; email: string } | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expected = signRaw(encoded);
  const sigBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<OptOutPayload>;
    if (
      typeof parsed.p !== "string" ||
      typeof parsed.e !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp < Date.now()) return null;
    return { phone: parsed.p, email: parsed.e };
  } catch {
    return null;
  }
}
