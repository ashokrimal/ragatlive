import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { getPool, ready } from "../client";
import { normalizePhone } from "@/shared/utils";
import {
  memIssuePhoneOtp,
  memIsPhoneVerified,
  memListPhoneVerifications,
  memMarkPhoneVerified,
} from "../memory";

export interface PhoneVerification {
  id: string;
  phone: string;
  expiresAt: string;
  attempts: number;
  verifiedAt: string | null;
  createdAt: string;
}

function hashCode(code: string, phone: string): string {
  return createHash("sha256").update(`${phone}:${code}`).digest("hex");
}

export function generateOtpCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export { hashCode };

export async function issuePhoneOtp(
  phone: string,
): Promise<{ code: string; expiresAt: string }> {
  const p = normalizePhone(phone) || phone.trim();
  if (!(await ready())) return memIssuePhoneOtp(p);
  const code = generateOtpCode();
  const hash = hashCode(code, p);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  // Invalidate any outstanding unverified codes for this number.
  await getPool().query(
    `DELETE FROM phone_verifications WHERE phone = $1 AND verified_at IS NULL`,
    [p],
  );
  const { rows } = await getPool().query<{ expires_at: Date }>(
    `INSERT INTO phone_verifications (id, phone, code_hash, expires_at)
     VALUES (gen_random_uuid(), $1, $2, $3)
     RETURNING expires_at`,
    [p, hash, expiresAt.toISOString()],
  );
  return { code, expiresAt: rows[0].expires_at.toISOString() };
}

type MemPhoneRow = {
  codeHash: string;
  expiresAt: string;
  attempts: number;
  verifiedAt: string | null;
  createdAt: string;
  phone: string;
};

/**
 * Timing-safe memory fallback (HIGH-05 parity). The memory store lives in
 * globals; read it here so this path compares hashes with timingSafeEqual,
 * exactly like the database path below. Attempts, expiry and the 5-try cap
 * match the database path. Never fall back to plain string comparison.
 */
function verifyMemPhoneOtp(
  phone: string,
  code: string,
): { ok: boolean; reason?: string } {
  const g = globalThis as unknown as {
    __ragatLiveMemoryDb?: { phoneVerifications?: MemPhoneRow[] };
  };
  const rows = (g.__ragatLiveMemoryDb?.phoneVerifications ?? [])
    .filter((r) => r.phone === phone)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const row = rows[0];
  if (!row) return { ok: false, reason: "no-code" };
  if (row.attempts >= 5) return { ok: false, reason: "too-many-attempts" };
  if (new Date(row.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  row.attempts += 1;
  const provided = Buffer.from(hashCode(code.trim(), phone), "hex");
  const stored = Buffer.from(row.codeHash, "hex");
  const match =
    provided.length === stored.length && timingSafeEqual(provided, stored);
  if (!match) return { ok: false, reason: "invalid-code" };
  row.verifiedAt = new Date().toISOString();
  return { ok: true };
}

export async function verifyPhoneOtp(
  phone: string,
  code: string,
): Promise<{ ok: boolean; reason?: string }> {
  const p = normalizePhone(phone) || phone.trim();
  if (!(await ready())) return verifyMemPhoneOtp(p, code);
  const pool = getPool();
  const { rows } = await pool.query<{
    id: string;
    code_hash: string;
    expires_at: Date;
    attempts: number;
  }>(
    `SELECT id, code_hash, expires_at, attempts
       FROM phone_verifications
      WHERE phone = $1
      ORDER BY created_at DESC
      LIMIT 1`,
    [p],
  );
  const row = rows[0];
  if (!row) return { ok: false, reason: "no-code" };
  if (row.attempts >= 5) return { ok: false, reason: "too-many-attempts" };
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  await pool.query(
    `UPDATE phone_verifications SET attempts = attempts + 1 WHERE id = $1`,
    [row.id],
  );
  const providedHash = Buffer.from(hashCode(code.trim(), p), "hex");
  const storedHash = Buffer.from(row.code_hash, "hex");
  const match =
    providedHash.length === storedHash.length &&
    timingSafeEqual(providedHash, storedHash);
  if (!match) {
    return { ok: false, reason: "invalid-code" };
  }
  await pool.query(
    `UPDATE phone_verifications SET verified_at = now() WHERE id = $1`,
    [row.id],
  );
  return { ok: true };
}

/**
 * Record a phone that Telegram proved with a shared contact. The row is the
 * same shape as an SMS-verified one, so every existing gate accepts it.
 */
export async function markPhoneVerifiedFromChannel(phone: string): Promise<void> {
  const p = normalizePhone(phone) || phone.trim();
  if (!(await ready())) {
    memMarkPhoneVerified(p);
    return;
  }
  await getPool().query(
    `INSERT INTO phone_verifications (id, phone, code_hash, expires_at, verified_at)
     VALUES (gen_random_uuid(), $1, $2, now(), now())`,
    [
      p,
      createHash("sha256")
        .update(`telegram:${p}:${Date.now()}`)
        .digest("hex"),
    ],
  );
}

export async function isPhoneVerified(phone: string): Promise<boolean> {
  const p = normalizePhone(phone) || phone.trim();
  if (!(await ready())) return memIsPhoneVerified(p);
  const { rows } = await getPool().query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM phone_verifications
        WHERE phone = $1 AND verified_at IS NOT NULL
          AND verified_at > now() - interval '30 days'
     ) AS exists`,
    [p],
  );
  return Boolean(rows[0]?.exists);
}

export async function listPhoneVerifications(
  phone: string,
): Promise<PhoneVerification[]> {
  const p = normalizePhone(phone) || phone.trim();
  if (!(await ready())) return memListPhoneVerifications(p);
  const { rows } = await getPool().query<{
    id: string;
    phone: string;
    expires_at: Date;
    attempts: number;
    verified_at: Date | null;
    created_at: Date;
  }>(
    `SELECT id, phone, expires_at, attempts, verified_at, created_at
       FROM phone_verifications WHERE phone = $1
       ORDER BY created_at DESC`,
    [p],
  );
  return rows.map((r) => ({
    id: r.id,
    phone: r.phone,
    expiresAt: r.expires_at.toISOString(),
    attempts: r.attempts,
    verifiedAt: r.verified_at ? r.verified_at.toISOString() : null,
    createdAt: r.created_at.toISOString(),
  }));
}
