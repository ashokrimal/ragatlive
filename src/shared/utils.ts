import type { BloodGroup } from "@/shared/types";
import { BLOOD_GROUPS } from "@/shared/types";

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

/** Normalise Nepali mobile numbers to E.164 (+9779XXXXXXXXX). */
export function normalizePhone(raw: string): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d]/g, "");
  let local = digits;

  if (local.startsWith("00977")) local = local.slice(5);
  else if (local.startsWith("977") && local.length > 10) local = local.slice(3);
  else if (local.startsWith("0") && local.length === 11) local = local.slice(1);

  if (!/^9[678]\d{8}$/.test(local)) return null;
  return `+977${local}`;
}

/** +977 98XX XXX XXX -> +977 98*****XX */
export function maskPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "");
  const local = digits.startsWith("977") ? digits.slice(3) : digits;
  if (local.length !== 10) return "hidden";
  return `+977 ${local.slice(0, 2)}${"*".repeat(6)}${local.slice(-2)}`;
}

export function lastFour(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "");
  return digits.slice(-4);
}

export function makeId(): string {
  return crypto.randomUUID();
}

/** Short donor ID for bot linking, e.g. RL-7K2M9Q. */
export function makeDonorCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "RL-";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  for (const byte of bytes) code += alphabet[byte % alphabet.length];
  return code;
}

/** Random, hard-to-guess request code, e.g. RX7K9M2P. */
export function makeShortCode(taken: Set<string>): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = "R";
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    for (const byte of bytes) code += alphabet[byte % alphabet.length];
    if (!taken.has(code)) return code;
  }
  return `R${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export function timeAgo(iso: string, now = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function hoursLeft(iso: string, now = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 3600000));
}

export function isBloodGroup(value: unknown): value is BloodGroup {
  return typeof value === "string" && (BLOOD_GROUPS as readonly string[]).includes(value);
}

export function absoluteUrl(path = "") {
  const base =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://ragatlive.vercel.app";
  return `${base}${path}`;
}

export function waShareLink(message: string) {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function waChatLink(phone: string, message?: string) {
  const digits = phone.replace(/[^\d]/g, "");
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${text}`;
}

export function requestOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.split(",")[0]?.trim();
  if (host && !host.startsWith("0.0.0.0")) {
    const proto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
    return `${proto}://${host}`;
  }
  return new URL(request.url).origin.replace("://0.0.0.0", "://localhost");
}

const EMAIL_RE =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

/** Normalise and validate an email address; returns null when invalid. */
export function normalizeEmail(raw: string): string | null {
  if (!raw) return null;
  // Reject control characters and line breaks to prevent header injection.
  if (/[\u0000-\u001f\u007f]/.test(raw)) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254) return null;
  if (!EMAIL_RE.test(trimmed)) return null;
  const [local, domain] = trimmed.split("@");
  if (!local || !domain || local.length > 64 || domain.length > 253) return null;
  return trimmed;
}

/** Mask an email address for UI/logs: alice@example.com -> a***@example.com */
export function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const at = email.indexOf("@");
  if (at <= 0) return null;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  return `${local[0]}***@${domain}`;
}

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
