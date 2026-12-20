import { getPool, ready } from "../client";
import { makeId } from "@/shared/utils";
import { memListAdminAudit, memRecordAdminAudit } from "../memory";

export interface AdminAuditRecord {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string | null;
  metadata?: Record<string, unknown>;
}

export async function recordAdminAudit(entry: {
  at: string;
  actor: string;
  action: string;
  target: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (!(await ready())) {
    memRecordAdminAudit(entry);
    return;
  }
  await getPool().query(
    `INSERT INTO admin_audit_log (id, actor, action, target, metadata, created_at)
     VALUES ($1::uuid, $2, $3, $4, $5::jsonb, $6)`,
    [
      makeId(),
      entry.actor,
      entry.action,
      entry.target,
      entry.metadata ? JSON.stringify(entry.metadata) : null,
      entry.at,
    ],
  );
}

export async function listAdminAudit(limit = 200): Promise<AdminAuditRecord[]> {
  const safeLimit = Math.min(1000, Math.max(1, limit));
  if (!(await ready())) return memListAdminAudit(safeLimit);
  const { rows } = await getPool().query<{
    id: string;
    actor: string;
    action: string;
    target: string | null;
    metadata: Record<string, unknown> | null;
    created_at: Date;
  }>(
    `SELECT id, actor, action, target, metadata, created_at
       FROM admin_audit_log
      ORDER BY created_at DESC
      LIMIT $1`,
    [safeLimit],
  );
  return rows.map((row) => ({
    id: row.id,
    at: row.created_at.toISOString(),
    actor: row.actor,
    action: row.action,
    target: row.target,
    metadata: row.metadata ?? undefined,
  }));
}