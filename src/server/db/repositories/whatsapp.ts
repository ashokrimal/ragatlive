import { Prisma } from "@/generated/prisma/client";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import { iso } from "../client";
import { makeId } from "@/shared/utils";
import type { MessageLog, WhatsAppSession } from "@/shared/types";
import {
  memClaimWhatsAppMessage,
  memClearSession,
  memGetSession,
  memLogMessage,
  memSaveSession,
} from "../memory";

export async function getSession(
  waId: string,
): Promise<WhatsAppSession | null> {
  if (!(await ready())) return memGetSession(waId);
  const row = await getPrisma().whatsAppSession.findUnique({
    where: { waId },
  });
  if (!row) return null;
  return {
    waId: row.waId,
    currentIntent: row.currentIntent as WhatsAppSession["currentIntent"],
    draftPayload: (row.draftPayload ?? {}) as Record<string, unknown>,
    updatedAt: iso(row.updatedAt),
  };
}

export async function saveSession(
  waId: string,
  intent: WhatsAppSession["currentIntent"],
  draftPayload: Record<string, unknown>,
): Promise<void> {
  if (!(await ready())) {
    memSaveSession(waId, intent, draftPayload);
    return;
  }
  const payload = (draftPayload ?? {}) as Prisma.InputJsonValue;
  const now = new Date();
  await getPrisma().whatsAppSession.upsert({
    where: { waId },
    create: {
      waId,
      currentIntent: intent,
      draftPayload: payload,
      updatedAt: now,
    },
    update: {
      currentIntent: intent,
      draftPayload: payload,
      updatedAt: now,
    },
  });
}

export async function clearSession(waId: string): Promise<void> {
  if (!(await ready())) {
    memClearSession(waId);
    return;
  }
  await getPrisma().whatsAppSession.deleteMany({ where: { waId } });
}

export async function logMessage(
  waId: string,
  direction: MessageLog["direction"],
  body: string,
): Promise<void> {
  if (!(await ready())) {
    memLogMessage(waId, direction, body);
    return;
  }
  const prisma = getPrisma();
  await prisma.messageLog.create({
    data: {
      id: makeId(),
      waId,
      direction,
      body,
    },
  });
  // Keep the log small, as the file store did (last 500 messages).
  const old = await prisma.messageLog.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: 500,
    select: { id: true },
  });
  if (old.length > 0) {
    await prisma.messageLog.deleteMany({
      where: { id: { in: old.map((row) => row.id) } },
    });
  }
}

/**
 * Claim one inbound WhatsApp message id before handling it. Meta retries until
 * it is acknowledged and every retry carries the same id, so the primary key is
 * what stops a retry from posting a request — or sending a reply — twice. Ids
 * older than a week are pruned in the same round trip; Meta gives up sooner.
 */
export async function claimWhatsAppMessage(messageId: string): Promise<boolean> {
  if (!(await ready())) return memClaimWhatsAppMessage(messageId);
  const prisma = getPrisma();
  const claimed = await prisma.webhookDelivery.createMany({
    data: [{ messageId: messageId.slice(0, 120) }],
    skipDuplicates: true,
  });
  await prisma.webhookDelivery.deleteMany({
    where: {
      receivedAt: { lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    },
  });
  return claimed.count > 0;
}
