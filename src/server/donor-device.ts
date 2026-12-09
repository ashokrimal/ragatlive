import crypto from "node:crypto";

/**
 * Device claim.
 *
 * A browser cannot read a MAC address, and device fingerprinting is unreliable
 * and privacy-hostile. Instead, a donor proves the phone once with the SMS code;
 * the server then puts a signed, HttpOnly cookie on that device. The cookie
 * lets this device manage the donor profile without typing the number again.
 * It holds no phone number in readable form beyond the signed payload, and the
 * APIs that use it never return the number.
 */

export const DONOR_DEVICE_COOKIE = "ragat_donor_device";
export const DONOR_DEVICE_TTL_SECONDS = 180 * 86_400;

interface DevicePayload {
  d: string;
  p: string;
  exp: number;
}

function secret(): string | null {
  return (
    process.env.ALERT_SIGNING_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.DEVICE_TOKEN_SECRET?.trim() ||
    null
  );
}

function sign(encoded: string, key: string): string {
  return crypto.createHmac("sha256", key).update(encoded).digest("base64url");
}

export function signDonorDeviceToken(
  donorId: string,
  phone: string,
): string | null {
  const key = secret();
  if (!key) return null;
  const payload: DevicePayload = {
    d: donorId,
    p: phone,
    exp: Date.now() + DONOR_DEVICE_TTL_SECONDS * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  return `${encoded}.${sign(encoded, key)}`;
}

export function verifyDonorDeviceToken(
  token: string | null | undefined,
): { donorId: string; phone: string } | null {
  const key = secret();
  if (!key || !token) return null;

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [encoded, signature] = parts;

  const expected = sign(encoded, key);
  const given = Buffer.from(signature, "utf8");
  const wanted = Buffer.from(expected, "utf8");
  if (given.length !== wanted.length) return null;
  if (!crypto.timingSafeEqual(given, wanted)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<DevicePayload>;
    if (
      typeof parsed.d !== "string" ||
      typeof parsed.p !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp < Date.now()) return null;
    return { donorId: parsed.d, phone: parsed.p };
  } catch {
    return null;
  }
}

/** Read one cookie from a plain Request without Next-specific helpers. */
export function readCookie(
  request: Request,
  name: string = DONOR_DEVICE_COOKIE,
): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(`${name}=`)) continue;
    const value = trimmed.slice(name.length + 1);
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}

export function donorFromRequest(request: Request): {
  donorId: string;
  phone: string;
} | null {
  return verifyDonorDeviceToken(readCookie(request));
}
