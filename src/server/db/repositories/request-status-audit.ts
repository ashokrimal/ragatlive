import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId } from "@/shared/utils";
import {
  memListRequestStatusChanges,
  memRecordRequestStatusChange,
} from "../memory";

export interface RequestStatusChange {
  id: string;
  at: string;
  shortCode: string;
  requestId: string | null;
  fromStatus: string | null;
  toStatus: string;
  actor: string | null;
}

export async function recordRequestStatusChange(entry: {
  shortCode: string;
  requestId?: string | null;
  fromStatus?: string | null;
  toStatus: string;
  actor?: string | null;
  at?: string;
}): Promise<void> {
  if (!(await ready())) {
    memRecordRequestStatusChange(entry);
    return;
  }
  await getPrisma().requestStatusChange.create({
    data: {
      id: makeId(),
      requestId: entry.requestId ?? null,
      shortCode: entry.shortCode.trim().toUpperCase(),
      fromStatus: entry.fromStatus ?? null,
      toStatus: entry.toStatus,
      actor: entry.actor ?? null,
      createdAt: new Date(entry.at ?? Date.now()),
    },
  });
}

export async function listRequestStatusChanges(
  shortCode: string,
  limit = 200,
): Promise<RequestStatusChange[]> {
  const safeLimit = Math.min(1000, Math.max(1, limit));
  if (!(await ready())) {
    return memListRequestStatusChanges(shortCode, safeLimit).map((entry) => ({
      id: entry.id,
      at: entry.at,
      shortCode: entry.shortCode,
      requestId: entry.requestId,
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      actor: entry.actor,
    }));
  }
  const rows = await getPrisma().requestStatusChange.findMany({
    where: {
      shortCode: { equals: shortCode.trim().toUpperCase(), mode: "insensitive" },
    },
    orderBy: { createdAt: "desc" },
    take: safeLimit,
  });
  return rows.map((row) => ({
    id: row.id,
    at: row.createdAt.toISOString(),
    shortCode: row.shortCode,
    requestId: row.requestId,
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    actor: row.actor,
  }));
}

// Aliases for discoverability.
export const recordRequestStatusAudit = recordRequestStatusChange;
export const listRequestStatusAudit = listRequestStatusChanges;
export const recordRequestStatusHistory = recordRequestStatusChange;
export const listRequestStatusHistory = listRequestStatusChanges;
export const getRequestStatusHistory = listRequestStatusChanges;
export const getRequestStatusAudit = listRequestStatusChanges;
