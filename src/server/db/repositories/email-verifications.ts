import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { getPool, ready } from "../client";
import { normalizeEmail } from "@/shared/utils";
import {
  memIssueEmailOtp,
  memIsEmailVerified,
} from "../memory";

function hashCode(code: string, email: string): string {
  return createHash("sha256").update(`${email}:${code}`).digest("hex");
}

function normalize(value: string): string {
  return normalizeEmail(value) ?? value.trim().toLowerCase();
}

export function generateEmailOtpCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/** Issue a six-digit code and drop any older unverified code for this address. */
export async function issueEmailOtp(
  email: string,
): Promise<{ code: string; expiresAt: string }> {
  const e = normalize(email);
  if (!(await ready())) return memIssueEmailOtp(e);
  const code = generateEmailOtpCode();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  await getPool().query(
    `DELETE FROM email_verifications WHERE email = $1 AND verified_at IS NULL`,
    [e],
  );
  const { rows } = await getPool().query<{ expires_at: Date }>(
    `INSERT INTO email_verifications (id, email, code_hash, expires_at)
     VALUES (gen_random_uuid(), $1, $2, $3)
     RETURNING expires_at`,
    [e, hashCode(code, e), expiresAt.toISOString()],
  );
  return { code, expiresAt: rows[0].expires_at.toISOString() };
}

type MemEmailRow = {
  codeHash: string;
  expiresAt: string;
  attempts: number;
  verifiedAt: string | null;
  createdAt: string;
  email: string;
};

/**
 * Timing-safe memory fallback (HIGH-05 parity). The memory store lives in
 * globals; read it here so this path compares hashes with timingSafeEqual,
 * exactly like the database path below. Attempts, expiry and the 5-try cap
 * match the database path. Never fall back to plain string comparison.
 */
function verifyMemEmailOtp(
  email: string,
  code: string,
): { ok: boolean; reason?: string } {
  const g = globalThis as unknown as {
    __ragatLiveMemoryDb?: { emailVerifications?: MemEmailRow[] };
  };
  const row = (g.__ragatLiveMemoryDb?.emailVerifications ?? [])
    .filter((r) => r.email === email)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!row) return { ok: false, reason: "no-code" };
  if (row.attempts >= 5) return { ok: false, reason: "too-many-attempts" };
  if (new Date(row.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  row.attempts += 1;
  const provided = Buffer.from(hashCode(code.trim(), email), "hex");
  const stored = Buffer.from(row.codeHash, "hex");
  const match =
    provided.length === stored.length && timingSafeEqual(provided, stored);
  if (!match) return { ok: false, reason: "invalid-code" };
  row.verifiedAt = new Date().toISOString();
  return { ok: true };
}

export async function verifyEmailOtp(
  email: string,
  code: string,
): Promise<{ ok: boolean; reason?: string }> {
  const e = normalize(email);
  if (!(await ready())) return verifyMemEmailOtp(e, code);
  const pool = getPool();
  const { rows } = await pool.query<{
    id: string;
    code_hash: string;
    expires_at: Date;
    attempts: number;
  }>(
    `SELECT id, code_hash, expires_at, attempts
       FROM email_verifications
      WHERE email = $1
      ORDER BY created_at DESC
      LIMIT 1`,
    [e],
  );
  const row = rows[0];
  if (!row) return { ok: false, reason: "no-code" };
  if (row.attempts >= 5) return { ok: false, reason: "too-many-attempts" };
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  await pool.query(
    `UPDATE email_verifications SET attempts = attempts + 1 WHERE id = $1`,
    [row.id],
  );
  const providedHash = Buffer.from(hashCode(code.trim(), e), "hex");
  const storedHash = Buffer.from(row.code_hash, "hex");
  const match =
    providedHash.length === storedHash.length &&
    timingSafeEqual(providedHash, storedHash);
  if (!match) {
    return { ok: false, reason: "invalid-code" };
  }
  await pool.query(
    `UPDATE email_verifications SET verified_at = now() WHERE id = $1`,
    [row.id],
  );
  return { ok: true };
}

export async function isEmailVerified(email: string): Promise<boolean> {
  const e = normalize(email);
  if (!(await ready())) return memIsEmailVerified(e);
  const { rows } = await getPool().query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM email_verifications
        WHERE email = $1 AND verified_at IS NOT NULL
          AND verified_at > now() - interval '30 days'
     ) AS exists`,
    [p],
  );
  return Boolean(rows[0]?.exists);
}
