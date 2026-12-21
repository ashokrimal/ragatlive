import { createHash, randomBytes } from "node:crypto";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId, normalizePhone } from "@/shared/utils";

/** The donor has ten minutes to open the bot and share the number. */
export const TELEGRAM_VERIFICATION_TTL_MS = 10 * 60 * 1000;

export interface TelegramVerification {
  id: string;
  phone: string;
  chatId: string | null;
  expiresAt: string;
  verifiedAt: string | null;
  createdAt: string;
}

interface MemoryVerification extends TelegramVerification {
  tokenHash: string;
}

const memory = new Map<string, MemoryVerification>();

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function normalize(phone: string): string {
  return normalizePhone(phone) || phone.trim();
}

function fromRow(row: {
  id: string;
  phone: string;
  chatId: bigint | null;
  expiresAt: Date;
  verifiedAt: Date | null;
  createdAt: Date;
}): TelegramVerification {
  return {
    id: row.id,
    phone: row.phone,
    chatId: row.chatId === null ? null : String(row.chatId),
    expiresAt: row.expiresAt.toISOString(),
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Issue a one-time token and return the raw value. Only the hash is stored, so
 * the link in the browser cannot be recovered from the database.
 */
export async function startTelegramVerification(
  phone: string,
): Promise<{ token: string; expiresAt: string }> {
  const p = normalize(phone);
  const token = randomBytes(24).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + TELEGRAM_VERIFICATION_TTL_MS);

  if (!(await ready())) {
    const id = `mem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const createdAt = new Date().toISOString();
    memory.set(id, {
      id,
      tokenHash,
      phone: p,
      chatId: null,
      expiresAt: expiresAt.toISOString(),
      verifiedAt: null,
      createdAt,
    });
    return { token, expiresAt: expiresAt.toISOString() };
  }

  const prisma = getPrisma();
  // One live link per number: a new request replaces the old one.
  await prisma.telegramVerification.deleteMany({
    where: { phone: p, verifiedAt: null },
  });
  const created = await prisma.telegramVerification.create({
    data: {
      id: makeId(),
      tokenHash,
      phone: p,
      expiresAt,
    },
  });
  return { token, expiresAt: created.expiresAt.toISOString() };
}

/**
 * Bind the link to the chat that opened it. Returns false for an unknown,
 * expired or already used link.
 */
export async function attachTelegramVerification(
  token: string,
  chatId: number | string,
): Promise<boolean> {
  const tokenHash = hashToken(token);
  const id = String(chatId);

  if (!(await ready())) {
    const row = [...memory.values()].find(
      (entry) =>
        entry.tokenHash === tokenHash &&
        entry.verifiedAt === null &&
        new Date(entry.expiresAt).getTime() > Date.now(),
    );
    if (!row) return false;
    row.chatId = id;
    return true;
  }

  const result = await getPrisma().telegramVerification.updateMany({
    where: {
      tokenHash,
      verifiedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { chatId: BigInt(id) },
  });
  return result.count > 0;
}

/** The newest live link for this chat, if any. */
export async function pendingTelegramVerificationForChat(
  chatId: number | string,
): Promise<TelegramVerification | null> {
  const id = String(chatId);

  if (!(await ready())) {
    const rows = [...memory.values()]
      .filter(
        (row) =>
          row.chatId === id &&
          row.verifiedAt === null &&
          new Date(row.expiresAt).getTime() > Date.now(),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return rows[0] ?? null;
  }

  const row = await getPrisma().telegramVerification.findFirst({
    where: {
      chatId: BigInt(id),
      verifiedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      phone: true,
      chatId: true,
      expiresAt: true,
      verifiedAt: true,
      createdAt: true,
    },
  });
  return row ? fromRow(row) : null;
}

/** Mark the link used. False when another request already completed it. */
export async function completeTelegramVerification(id: string): Promise<boolean> {
  if (!(await ready())) {
    const row = memory.get(id);
    if (!row || row.verifiedAt || new Date(row.expiresAt).getTime() <= Date.now()) {
      return false;
    }
    row.verifiedAt = new Date().toISOString();
    return true;
  }

  const result = await getPrisma().telegramVerification.updateMany({
    where: {
      id,
      verifiedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { verifiedAt: new Date() },
  });
  return result.count > 0;
}

/** The form polls this; a verified row is the only success signal. */
export async function telegramVerificationStatus(
  token: string,
): Promise<{ verified: boolean; expired: boolean } | null> {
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

  const row = await getPrisma().telegramVerification.findUnique({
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
