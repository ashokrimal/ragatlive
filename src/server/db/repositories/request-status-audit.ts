import { getPool, ready } from "../client";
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
  await getPool().query(
    `INSERT INTO request_status_changes (id, request_id, short_code, from_status, to_status, actor, created_at)
     VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7)`,
    [
      makeId(),
      entry.requestId ?? null,
      entry.shortCode.trim().toUpperCase(),
      entry.fromStatus ?? null,
      entry.toStatus,
      entry.actor ?? null,
      entry.at ?? new Date().toISOString(),
    ],
  );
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
  const { rows } = await getPool().query<{
    id: string;
    request_id: string | null;
    short_code: string;
    from_status: string | null;
    to_status: string;
    actor: string | null;
    created_at: Date;
  }>(
    `SELECT id, request_id, short_code, from_status, to_status, actor, created_at
       FROM request_status_changes
      WHERE upper(short_code) = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [shortCode.trim().toUpperCase(), safeLimit],
  );
  return rows.map((row) => ({
    id: row.id,
    at: row.created_at.toISOString(),
    shortCode: row.short_code,
    requestId: row.request_id,
    fromStatus: row.from_status,
    toStatus: row.to_status,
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