import { createHash, randomBytes } from "node:crypto";
import { getPool, ready } from "../client";
import { normalizePhone } from "@/shared/utils";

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
  chat_id: string | number | null;
  expires_at: Date;
  verified_at: Date | null;
  created_at: Date;
}): TelegramVerification {
  return {
    id: row.id,
    phone: row.phone,
    chatId: row.chat_id === null ? null : String(row.chat_id),
    expiresAt: row.expires_at.toISOString(),
    verifiedAt: row.verified_at ? row.verified_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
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

  // One live link per number: a new request replaces the old one.
  await getPool().query(
    `DELETE FROM telegram_verifications
      WHERE phone = $1 AND verified_at IS NULL`,
    [p],
  );
  const { rows } = await getPool().query<{ expires_at: Date }>(
    `INSERT INTO telegram_verifications (id, token_hash, phone, expires_at)
     VALUES (gen_random_uuid(), $1, $2, $3)
     RETURNING expires_at`,
    [tokenHash, p, expiresAt.toISOString()],
  );
  return { token, expiresAt: rows[0].expires_at.toISOString() };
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

  const { rowCount } = await getPool().query(
    `UPDATE telegram_verifications
        SET chat_id = $1
      WHERE token_hash = $2
        AND verified_at IS NULL
        AND expires_at > now()`,
    [id, tokenHash],
  );
  return (rowCount ?? 0) > 0;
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

  const { rows } = await getPool().query<{
    id: string;
    phone: string;
    chat_id: string | null;
    expires_at: Date;
    verified_at: Date | null;
    created_at: Date;
  }>(
    `SELECT id, phone, chat_id, expires_at, verified_at, created_at
       FROM telegram_verifications
      WHERE chat_id = $1
        AND verified_at IS NULL
        AND expires_at > now()
      ORDER BY created_at DESC
      LIMIT 1`,
    [id],
  );
  return rows[0] ? fromRow(rows[0]) : null;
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

  const { rowCount } = await getPool().query(
    `UPDATE telegram_verifications
        SET verified_at = now()
      WHERE id = $1
        AND verified_at IS NULL
        AND expires_at > now()`,
    [id],
  );
  return (rowCount ?? 0) > 0;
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

  const { rows } = await getPool().query<{
    expires_at: Date;
    verified_at: Date | null;
  }>(
    `SELECT expires_at, verified_at
       FROM telegram_verifications
      WHERE token_hash = $1
      LIMIT 1`,
    [tokenHash],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    verified: row.verified_at !== null,
    expired:
      row.verified_at === null && row.expires_at.getTime() <= Date.now(),
  };
}
