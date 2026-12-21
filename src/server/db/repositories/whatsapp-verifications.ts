import { createHash, randomBytes } from "node:crypto";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId, normalizePhone } from "@/shared/utils";

/** The donor has ten minutes to send the message from their phone. */
export const WHATSAPP_VERIFICATION_TTL_MS = 10 * 60 * 1000;

export interface WhatsAppVerificationStatus {
  verified: boolean;
  expired: boolean;
}

interface MemoryRow {
  id: string;
  tokenHash: string;
  phone: string;
  expiresAt: string;
  verifiedAt: string | null;
  createdAt: string;
}

const memory = new Map<string, MemoryRow>();

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function normalize(phone: string): string {
  return normalizePhone(phone) || phone.trim();
}

export async function startWhatsAppVerification(
  phone: string,
): Promise<{ token: string; expiresAt: string }> {
  const p = normalize(phone);
  const token = randomBytes(24).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + WHATSAPP_VERIFICATION_TTL_MS);

  if (!(await ready())) {
    const id = `mem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const now = new Date().toISOString();
    memory.set(id, {
      id,
      tokenHash,
      phone: p,
      expiresAt: expiresAt.toISOString(),
      verifiedAt: null,
      createdAt: now,
    });
    return { token, expiresAt: expiresAt.toISOString() };
  }

  const prisma = getPrisma();
  // One live link per number: a new request replaces the old one.
  await prisma.whatsAppVerification.deleteMany({
    where: { phone: p, verifiedAt: null },
  });
  const created = await prisma.whatsAppVerification.create({
    data: {
      id: makeId(),
      tokenHash,
      phone: p,
      expiresAt,
    },
  });
  return { token, expiresAt: created.expiresAt.toISOString() };
}

export type WhatsAppVerifyOutcome =
  | { ok: true }
  | { ok: false; reason: "invalid" | "used" | "wrong-phone" };

/**
 * Check a token sent from WhatsApp. The sender's number must be the number the
 * form stored, so a forwarded link cannot verify someone else's number.
 */
export async function verifyWhatsAppToken(
  token: string,
  senderPhone: string,
): Promise<WhatsAppVerifyOutcome> {
  const tokenHash = hashToken(token);
  const sender = normalize(senderPhone);

  if (!(await ready())) {
    const row = [...memory.values()].find((entry) => entry.tokenHash === tokenHash);
    if (!row) return { ok: false, reason: "invalid" };
    if (row.verifiedAt) return { ok: false, reason: "used" };
    if (new Date(row.expiresAt).getTime() <= Date.now()) {
      return { ok: false, reason: "invalid" };
    }
    if (row.phone !== sender) return { ok: false, reason: "wrong-phone" };
    row.verifiedAt = new Date().toISOString();
    return { ok: true };
  }

  const prisma = getPrisma();
  const row = await prisma.whatsAppVerification.findUnique({
    where: { tokenHash },
    select: { id: true, phone: true, expiresAt: true, verifiedAt: true },
  });
  if (!row) return { ok: false, reason: "invalid" };
  if (row.verifiedAt) return { ok: false, reason: "used" };
  if (row.expiresAt.getTime() <= Date.now()) {
    return { ok: false, reason: "invalid" };
  }
  if (row.phone !== sender) return { ok: false, reason: "wrong-phone" };

  const result = await prisma.whatsAppVerification.updateMany({
    where: { id: row.id, verifiedAt: null },
    data: { verifiedAt: new Date() },
  });
  return result.count > 0 ? { ok: true } : { ok: false, reason: "used" };
}

/** The form polls this; a verified row is the only success signal. */
export async function whatsappVerificationStatus(
  token: string,
): Promise<WhatsAppVerificationStatus | null> {
  const tokenHash = hashToken(token);

  if (!(await ready())) {
    const row = [...memory.values()].find((entry) => entry.tokenHash === tokenHash);
    if (!row) return null;
    return {
      verified: row.verifiedAt !== null,
      expired:
        row.verifiedAt === null &&
        new Date(row.expiresAt).getTime() <= Date.now(),
    };
  }

  const row = await getPrisma().whatsAppVerification.findUnique({
    where: { tokenHash },
    select: { expiresAt: true, verifiedAt: true },
  });
  if (!row) return null;
  return {
    verified: row.verifiedAt !== null,
    expired:
      row.verifiedAt === null && row.expiresAt.getTime() <= Date.now(),
  };
}
