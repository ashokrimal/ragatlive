import type { BloodGroup } from "@/shared/types";
import { BLOOD_GROUPS } from "@/shared/types";

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

import {
  detectPackForPhone,
  getActiveCountryPack,
  maskPhoneForPack,
  normalizePhoneForPack,
  type CountryPack,
} from "@/data/countries";

export type PhonePackArg = string | CountryPack;

/** Normalise a mobile number to E.164 using the active country pack. */
export function normalizePhone(
  raw: string,
  packOrCode?: PhonePackArg,
): string | null {
  const primary = normalizePhoneForPack(
    raw,
    packOrCode ?? getActiveCountryPack(),
  );
  if (primary || packOrCode) return primary;
  // An explicit foreign calling code should still normalise (e.g. a bot
  // contact card), even when it is not the active pack.
  const detected = detectPackForPhone(raw);
  if (detected) return normalizePhoneForPack(raw, detected);
  // Do not retry a bare national number against every other pack: a Nepali
  // typo such as "9999999999" would otherwise become a valid Indian number.
  return null;
}

/** True when the input is a valid mobile number for the pack. */
export function isValidPhoneInput(
  raw: string,
  packOrCode?: PhonePackArg,
): boolean {
  return Boolean(normalizePhone(raw, packOrCode));
}

/** Mask a mobile number for display, e.g. +<calling code> 98******78. */
export function maskPhone(
  phone: string | null | undefined,
  packOrCode?: PhonePackArg,
): string | null {
  return maskPhoneForPack(phone, packOrCode);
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

export function hoursLeft(iso: string, now = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 3600000));
}

function expiryTimeZone(): string {
  return getActiveCountryPack().code === "in" ? "Asia/Kolkata" : "Asia/Kathmandu";
}

export function formatExpiryTime(
  iso: string,
  lang = "en",
  now = Date.now(),
): string {
  const date = new Date(iso);
  const current = new Date(now);
  const locale = lang === "ne" ? "ne-NP" : "en-GB";
  const timeZone = expiryTimeZone();
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  const dayKey = (value: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(value);
  if (dayKey(date) === dayKey(current)) {
    return `${lang === "ne" ? "आज" : "today"} ${time}`;
  }
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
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
