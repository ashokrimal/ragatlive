import { createHash, randomInt } from "node:crypto";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId, normalizePhone } from "@/shared/utils";
import {
  memIssuePhoneOtp,
  memVerifyPhoneOtp,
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
  const prisma = getPrisma();
  const code = generateOtpCode();
  const hash = hashCode(code, p);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  // Invalidate any outstanding unverified codes for this number.
  await prisma.phoneVerification.deleteMany({
    where: { phone: p, verifiedAt: null },
  });
  const created = await prisma.phoneVerification.create({
    data: {
      id: makeId(),
      phone: p,
      codeHash: hash,
      expiresAt,
    },
  });
  return { code, expiresAt: created.expiresAt.toISOString() };
}

export async function verifyPhoneOtp(
  phone: string,
  code: string,
): Promise<{ ok: boolean; reason?: string }> {
  const p = normalizePhone(phone) || phone.trim();
  if (!(await ready())) return memVerifyPhoneOtp(p, code);
  const prisma = getPrisma();
  const row = await prisma.phoneVerification.findFirst({
    where: { phone: p },
    orderBy: { createdAt: "desc" },
    select: { id: true, codeHash: true, expiresAt: true, attempts: true },
  });
  if (!row) return { ok: false, reason: "no-code" };
  if (row.attempts >= 5) return { ok: false, reason: "too-many-attempts" };
  if (row.expiresAt.getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  await prisma.phoneVerification.update({
    where: { id: row.id },
    data: { attempts: { increment: 1 } },
  });
  if (hashCode(code.trim(), p) !== row.codeHash) {
    return { ok: false, reason: "invalid-code" };
  }
  await prisma.phoneVerification.update({
    where: { id: row.id },
    data: { verifiedAt: new Date() },
  });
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
  const now = new Date();
  await getPrisma().phoneVerification.create({
    data: {
      id: makeId(),
      phone: p,
      codeHash: createHash("sha256")
        .update(`telegram:${p}:${Date.now()}`)
        .digest("hex"),
      expiresAt: now,
      verifiedAt: now,
    },
  });
}

export async function isPhoneVerified(phone: string): Promise<boolean> {
  const p = normalizePhone(phone) || phone.trim();
  if (!(await ready())) return memIsPhoneVerified(p);
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const found = await getPrisma().phoneVerification.findFirst({
    where: { phone: p, verifiedAt: { gt: cutoff } },
    select: { id: true },
  });
  return Boolean(found);
}

export async function listPhoneVerifications(
  phone: string,
): Promise<PhoneVerification[]> {
  const p = normalizePhone(phone) || phone.trim();
  if (!(await ready())) return memListPhoneVerifications(p);
  const rows = await getPrisma().phoneVerification.findMany({
    where: { phone: p },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    phone: r.phone,
    expiresAt: r.expiresAt.toISOString(),
    attempts: r.attempts,
    verifiedAt: r.verifiedAt ? r.verifiedAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));
}
