import { createHash, randomInt } from "node:crypto";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId, normalizeEmail } from "@/shared/utils";
import {
  memIssueEmailOtp,
  memVerifyEmailOtp,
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
  const prisma = getPrisma();
  const code = generateEmailOtpCode();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  await prisma.emailVerification.deleteMany({
    where: { email: e, verifiedAt: null },
  });
  const created = await prisma.emailVerification.create({
    data: {
      id: makeId(),
      email: e,
      codeHash: hashCode(code, e),
      expiresAt,
    },
  });
  return { code, expiresAt: created.expiresAt.toISOString() };
}

export async function verifyEmailOtp(
  email: string,
  code: string,
): Promise<{ ok: boolean; reason?: string }> {
  const e = normalize(email);
  if (!(await ready())) return memVerifyEmailOtp(e, code);
  const prisma = getPrisma();
  const row = await prisma.emailVerification.findFirst({
    where: { email: e },
    orderBy: { createdAt: "desc" },
    select: { id: true, codeHash: true, expiresAt: true, attempts: true },
  });
  if (!row) return { ok: false, reason: "no-code" };
  if (row.attempts >= 5) return { ok: false, reason: "too-many-attempts" };
  if (row.expiresAt.getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  await prisma.emailVerification.update({
    where: { id: row.id },
    data: { attempts: { increment: 1 } },
  });
  if (hashCode(code.trim(), e) !== row.codeHash) {
    return { ok: false, reason: "invalid-code" };
  }
  await prisma.emailVerification.update({
    where: { id: row.id },
    data: { verifiedAt: new Date() },
  });
  return { ok: true };
}

export async function isEmailVerified(email: string): Promise<boolean> {
  const e = normalize(email);
  if (!(await ready())) return memIsEmailVerified(e);
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const found = await getPrisma().emailVerification.findFirst({
    where: { email: e, verifiedAt: { gt: cutoff } },
    select: { id: true },
  });
  return Boolean(found);
}
