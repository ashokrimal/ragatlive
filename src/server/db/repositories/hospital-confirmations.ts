import { getPool, ready, iso, mapRequest, type RequestRow } from "../client";
import crypto from "node:crypto";
import {
  memIssueHospitalConfirmation,
  memConfirmHospitalRequest,
  memRevokeHospitalConfirmation,
  memIsHospitalConfirmed,
  memGetRequestByCode,
} from "../memory";

export interface HospitalConfirmationResult {
  token: string;
  expiresAt: string;
}

export async function issueHospitalConfirmation(
  code: string,
  ttlMs = 24 * 60 * 60 * 1000,
): Promise<HospitalConfirmationResult | null> {
  if (!(await ready())) {
    const token = memIssueHospitalConfirmation(code, ttlMs);
    if (!token) return null;
    const request = memGetRequestByCode(code);
    return token
      ? { token, expiresAt: (request as any)?.hospitalConfirmationExpiresAt ?? new Date(Date.now() + ttlMs).toISOString() }
      : null;
  }
  const normalized = code.trim().toUpperCase();
  const { rows } = await getPool().query<{ id: string; status: string; expires_at: Date }>(
    `SELECT id, status, expires_at FROM blood_requests WHERE upper(short_code) = $1 LIMIT 1`,
    [normalized],
  );
  const row = rows[0];
  if (!row || row.status !== "ACTIVE") return null;
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + ttlMs);
  const updated = await getPool().query(
    `UPDATE blood_requests
        SET hospital_confirmation_token_hash = $2,
            hospital_confirmation_expires_at = $3,
            hospital_confirmed_at = NULL,
            hospital_confirmed_by_name = NULL,
            hospital_confirmed_by_role = NULL
      WHERE upper(short_code) = $1
        AND status = 'ACTIVE'
      RETURNING hospital_confirmation_expires_at`,
    [normalized, tokenHash, expiresAt.toISOString()],
  );
  if (!updated.rows[0]) return null;
  return { token, expiresAt: iso(updated.rows[0].hospital_confirmation_expires_at) };
}

export async function confirmHospitalRequest(
  code: string,
  token: string,
  name: string,
  role: string,
): Promise<boolean> {
  if (!(await ready())) {
    return memConfirmHospitalRequest(code, token, name, role);
  }
  const normalized = code.trim().toUpperCase();
  const trimmed = token.trim();
  if (!trimmed || !name.trim() || !role.trim()) return false;
  const tokenHash = crypto.createHash("sha256").update(trimmed).digest("hex");
  const { rows } = await getPool().query<{ id: string }>(
    `UPDATE blood_requests
        SET hospital_confirmed_at = now(),
            hospital_confirmed_by_name = $3,
            hospital_confirmed_by_role = $4,
            hospital_verified = true,
            hospital_confirmation_token_hash = NULL,
            hospital_confirmation_expires_at = NULL
      WHERE upper(short_code) = $1
        AND status = 'ACTIVE'
        AND hospital_confirmation_token_hash = $2
        AND hospital_confirmation_expires_at IS NOT NULL
        AND hospital_confirmation_expires_at > now()
      RETURNING id`,
    [normalized, tokenHash, name.trim().slice(0, 120), role.trim().slice(0, 120)],
  );
  return rows.length > 0;
}

export async function revokeHospitalConfirmation(code: string): Promise<void> {
  if (!(await ready())) {
    memRevokeHospitalConfirmation(code);
    return;
  }
  await getPool().query(
    `UPDATE blood_requests
        SET hospital_confirmation_token_hash = NULL,
            hospital_confirmation_expires_at = NULL
      WHERE upper(short_code) = $1`,
    [code.trim().toUpperCase()],
  );
}

export async function isHospitalConfirmed(code: string): Promise<boolean> {
  if (!(await ready())) return memIsHospitalConfirmed(code);
  const { rows } = await getPool().query<{ hospital_confirmed_at: Date | null }>(
    `SELECT hospital_confirmed_at FROM blood_requests WHERE upper(short_code) = $1 LIMIT 1`,
    [code.trim().toUpperCase()],
  );
  return Boolean(rows[0]?.hospital_confirmed_at);
}

export async function getHospitalConfirmation(code: string): Promise<{
  confirmed: boolean;
  confirmedAt: string | null;
  confirmedByName: string | null;
  confirmedByRole: string | null;
  pending: boolean;
  expiresAt: string | null;
}> {
  if (!(await ready())) {
    const r = memGetRequestByCode(code);
    return {
      confirmed: Boolean(r?.hospitalConfirmedAt),
      confirmedAt: r?.hospitalConfirmedAt ?? null,
      confirmedByName: r?.hospitalConfirmedByName ?? null,
      confirmedByRole: r?.hospitalConfirmedByRole ?? null,
      pending: Boolean(r?.hospitalConfirmationTokenHash),
      expiresAt: r?.hospitalConfirmationExpiresAt ?? null,
    };
  }
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests WHERE upper(short_code) = $1 LIMIT 1`,
    [code.trim().toUpperCase()],
  );
  const r = rows[0] ? mapRequest(rows[0]) : null;
  return {
    confirmed: Boolean(r?.hospitalConfirmedAt),
    confirmedAt: r?.hospitalConfirmedAt ?? null,
    confirmedByName: r?.hospitalConfirmedByName ?? null,
    confirmedByRole: r?.hospitalConfirmedByRole ?? null,
    pending: Boolean(r?.hospitalConfirmationTokenHash),
    expiresAt: r?.hospitalConfirmationExpiresAt ?? null,
  };
}