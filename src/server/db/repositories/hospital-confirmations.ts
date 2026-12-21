import crypto from "node:crypto";
import { ready, iso } from "../client";
import { getPrisma } from "../prisma";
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

const byShortCode = (code: string) => ({
  shortCode: { equals: code.trim().toUpperCase(), mode: "insensitive" as const },
});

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
  const prisma = getPrisma();
  const normalized = code.trim().toUpperCase();
  const row = await prisma.bloodRequest.findFirst({
    where: byShortCode(normalized),
    select: { id: true, status: true },
  });
  if (!row || row.status !== "ACTIVE") return null;
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + ttlMs);
  const updated = await prisma.bloodRequest.updateMany({
    where: { ...byShortCode(normalized), status: "ACTIVE" },
    data: {
      hospitalConfirmationTokenHash: tokenHash,
      hospitalConfirmationExpiresAt: expiresAt,
      hospitalConfirmedAt: null,
      hospitalConfirmedByName: null,
      hospitalConfirmedByRole: null,
    },
  });
  if (updated.count === 0) return null;
  return { token, expiresAt: iso(expiresAt) };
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
  const updated = await getPrisma().bloodRequest.updateMany({
    where: {
      ...byShortCode(normalized),
      status: "ACTIVE",
      hospitalConfirmationTokenHash: tokenHash,
      hospitalConfirmationExpiresAt: { not: null, gt: new Date() },
    },
    data: {
      hospitalConfirmedAt: new Date(),
      hospitalConfirmedByName: name.trim().slice(0, 120),
      hospitalConfirmedByRole: role.trim().slice(0, 120),
      hospitalVerified: true,
      hospitalConfirmationTokenHash: null,
      hospitalConfirmationExpiresAt: null,
    },
  });
  return updated.count > 0;
}

export async function revokeHospitalConfirmation(code: string): Promise<void> {
  if (!(await ready())) {
    memRevokeHospitalConfirmation(code);
    return;
  }
  await getPrisma().bloodRequest.updateMany({
    where: byShortCode(code),
    data: {
      hospitalConfirmationTokenHash: null,
      hospitalConfirmationExpiresAt: null,
    },
  });
}

export async function isHospitalConfirmed(code: string): Promise<boolean> {
  if (!(await ready())) return memIsHospitalConfirmed(code);
  const row = await getPrisma().bloodRequest.findFirst({
    where: byShortCode(code),
    select: { hospitalConfirmedAt: true },
  });
  return Boolean(row?.hospitalConfirmedAt);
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
  const r = await getPrisma().bloodRequest.findFirst({
    where: byShortCode(code),
    select: {
      hospitalConfirmedAt: true,
      hospitalConfirmedByName: true,
      hospitalConfirmedByRole: true,
      hospitalConfirmationTokenHash: true,
      hospitalConfirmationExpiresAt: true,
    },
  });
  return {
    confirmed: Boolean(r?.hospitalConfirmedAt),
    confirmedAt: r?.hospitalConfirmedAt ? iso(r.hospitalConfirmedAt) : null,
    confirmedByName: r?.hospitalConfirmedByName ?? null,
    confirmedByRole: r?.hospitalConfirmedByRole ?? null,
    pending: Boolean(r?.hospitalConfirmationTokenHash),
    expiresAt: r?.hospitalConfirmationExpiresAt
      ? iso(r.hospitalConfirmationExpiresAt)
      : null,
  };
}
