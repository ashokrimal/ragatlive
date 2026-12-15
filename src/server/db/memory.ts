/**
 * Public entry for the in-memory store.
 *
 * The store code lives in `./memory-core`. This file re-exports it and
 * replaces the two OTP verify functions with versions that compare the
 * stored and typed code hashes in constant time (#312).
 */
export * from "./memory-core";

import { createHash, timingSafeEqual } from "node:crypto";

import { normalizePhone } from "@/shared/utils";

interface MemoryOtpRow {
  phone?: string;
  email?: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  verifiedAt: string | null;
  createdAt: string;
}

interface MemoryOtpStore {
  phoneVerifications?: MemoryOtpRow[];
  emailVerifications?: MemoryOtpRow[];
}

function otpStore(): MemoryOtpStore {
  const g = globalThis as unknown as { __ragatLiveMemoryDb?: MemoryOtpStore };
  return g.__ragatLiveMemoryDb ?? {};
}

/** Same hash that memory-core writes for a code. */
function hashCode(code: string, scope: string): string {
  return createHash("sha256").update(`${scope}:${code}`).digest("hex");
}

/** Constant-time compare of two hex-encoded hashes; length check first. */
function hashMatches(providedHex: string, storedHex: string): boolean {
  const provided = Buffer.from(providedHex, "hex");
  const stored = Buffer.from(storedHex, "hex");
  if (provided.length !== stored.length) return false;
  return timingSafeEqual(provided, stored);
}

export function memVerifyPhoneOtp(
  phone: string,
  code: string,
): { ok: boolean; reason?: string } {
  const p = normalizePhone(phone) || phone.trim();
  const rows = (otpStore().phoneVerifications ?? [])
    .filter((r) => r.phone === p)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const row = rows[0];
  if (!row) return { ok: false, reason: "no-code" };
  if (row.attempts >= 5) return { ok: false, reason: "too-many-attempts" };
  if (new Date(row.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  row.attempts += 1;
  if (!hashMatches(hashCode(code.trim(), p), row.codeHash)) {
    return { ok: false, reason: "invalid-code" };
  }
  row.verifiedAt = new Date().toISOString();
  return { ok: true };
}

export function memVerifyEmailOtp(
  email: string,
  code: string,
): { ok: boolean; reason?: string } {
  const e = email.trim().toLowerCase();
  const row = (otpStore().emailVerifications ?? [])
    .filter((r) => r.email === e)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!row) return { ok: false, reason: "no-code" };
  if (row.attempts >= 5) return { ok: false, reason: "too-many-attempts" };
  if (new Date(row.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  row.attempts += 1;
  if (!hashMatches(hashCode(code.trim(), e), row.codeHash)) {
    return { ok: false, reason: "invalid-code" };
  }
  row.verifiedAt = new Date().toISOString();
  return { ok: true };
}
