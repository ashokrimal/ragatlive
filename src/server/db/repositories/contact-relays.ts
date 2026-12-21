import { createHash } from "node:crypto";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId } from "@/shared/utils";
import {
  memCreateContactRelay,
  memGetContactRelayByCode,
  memCloseContactRelaysForRequest,
  memCloseContactRelay,
  memListContactRelaysForRequest,
  memRecordRelayMessage,
  memCountRelayMessages,
  memCloseStaleRelays,
  type ContactRelay as MemContactRelay,
} from "../memory";

export interface ContactRelay {
  id: string;
  code: string;
  requestId: string;
  donorPhone: string;
  donorWaId: string | null;
  requesterWaId: string | null;
  status: "OPEN" | "CLOSED";
  createdAt: string;
}

function fromMem(r: MemContactRelay): ContactRelay {
  return {
    id: r.id,
    code: r.code,
    requestId: r.requestId,
    donorPhone: r.donorPhone,
    donorWaId: r.donorWaId,
    requesterWaId: r.requesterWaId,
    status: r.status,
    createdAt: r.createdAt,
  };
}

interface RelayRow {
  id: string;
  code: string;
  requestId: string;
  donorPhone: string;
  donorWaId: string | null;
  requesterWaId: string | null;
  status: string;
  createdAt: Date;
}

function fromRow(r: RelayRow): ContactRelay {
  return {
    id: r.id,
    code: r.code,
    requestId: r.requestId,
    donorPhone: r.donorPhone,
    donorWaId: r.donorWaId,
    requesterWaId: r.requesterWaId,
    status: r.status as "OPEN" | "CLOSED",
    createdAt: r.createdAt.toISOString(),
  };
}

const RELAY_SELECT = {
  id: true,
  code: true,
  requestId: true,
  donorPhone: true,
  donorWaId: true,
  requesterWaId: true,
  status: true,
  createdAt: true,
} as const;

export async function createContactRelay(input: {
  requestId: string;
  donorPhone: string;
  donorWaId?: string | null;
  requesterWaId?: string | null;
}): Promise<ContactRelay> {
  if (!(await ready())) {
    return fromMem(memCreateContactRelay(input));
  }
  const prisma = getPrisma();
  // Reuse an open relay for the same request+donor.
  const existing = await prisma.contactRelay.findFirst({
    where: {
      requestId: input.requestId,
      donorPhone: input.donorPhone,
      status: "OPEN",
    },
    select: RELAY_SELECT,
  });
  if (existing) return fromRow(existing);

  // Mint a unique code.
  let code = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < 6; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    code = out;
    const clash = await prisma.contactRelay.findUnique({
      where: { code },
      select: { id: true },
    });
    if (!clash) break;
  }
  const created = await prisma.contactRelay.create({
    data: {
      id: makeId(),
      code,
      requestId: input.requestId,
      donorPhone: input.donorPhone,
      donorWaId: input.donorWaId ?? null,
      requesterWaId: input.requesterWaId ?? null,
    },
    select: RELAY_SELECT,
  });
  return fromRow(created);
}

export async function getContactRelayByCode(code: string): Promise<ContactRelay | null> {
  await closeStaleRelays();
  if (!(await ready())) {
    memCloseStaleRelays();
    const r = memGetContactRelayByCode(code);
    return r ? fromMem(r) : null;
  }
  const row = await getPrisma().contactRelay.findFirst({
    where: { code: { equals: code.trim(), mode: "insensitive" } },
    select: RELAY_SELECT,
  });
  return row ? fromRow(row) : null;
}

export async function closeContactRelaysForRequest(requestId: string): Promise<void> {
  if (!(await ready())) {
    memCloseContactRelaysForRequest(requestId);
    return;
  }
  await getPrisma().contactRelay.updateMany({
    where: { requestId },
    data: { status: "CLOSED" },
  });
}

export async function closeContactRelay(relayId: string): Promise<void> {
  if (!(await ready())) {
    memCloseContactRelay(relayId);
    return;
  }
  await getPrisma().contactRelay.updateMany({
    where: { id: relayId },
    data: { status: "CLOSED" },
  });
}

export async function listContactRelaysForRequest(requestId: string): Promise<ContactRelay[]> {
  if (!(await ready())) {
    return memListContactRelaysForRequest(requestId).map(fromMem);
  }
  const rows = await getPrisma().contactRelay.findMany({
    where: { requestId },
    orderBy: { createdAt: "desc" },
    select: RELAY_SELECT,
  });
  return rows.map(fromRow);
}
export const RELAY_MESSAGE_CAP = 100;

export async function recordRelayMessage(input: {
  relayId: string;
  senderWaId: string;
  body: string;
}): Promise<{ id: string; count: number }> {
  if (!(await ready())) {
    return memRecordRelayMessage(input);
  }
  const bodyHash = createHash("sha256").update(input.body).digest("hex");
  const created = await getPrisma().relayMessage.create({
    data: {
      id: makeId(),
      relayId: input.relayId,
      senderWaId: input.senderWaId,
      bodyHash,
      bodyLength: input.body.length,
    },
    select: { id: true },
  });
  const count = await countRelayMessages(input.relayId);
  return { id: created.id, count };
}

export async function countRelayMessages(relayId: string): Promise<number> {
  if (!(await ready())) return memCountRelayMessages(relayId);
  return getPrisma().relayMessage.count({ where: { relayId } });
}

export async function closeStaleRelays(now: Date = new Date()): Promise<number> {
  if (!(await ready())) return memCloseStaleRelays(now);
  const prisma = getPrisma();
  const cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const active = await prisma.relayMessage.findMany({
    where: { createdAt: { gt: cutoff } },
    distinct: ["relayId"],
    select: { relayId: true },
  });
  const result = await prisma.contactRelay.updateMany({
    where: {
      status: "OPEN",
      createdAt: { lt: cutoff },
      id: { notIn: active.map((row) => row.relayId) },
    },
    data: { status: "CLOSED" },
  });
  return result.count;
}
