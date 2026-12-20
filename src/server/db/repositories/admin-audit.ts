import { Prisma } from "@/generated/prisma/client";
import { ready } from "../client";
import { getPrisma } from "../prisma";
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
  await getPrisma().adminAuditLog.create({
    data: {
      id: makeId(),
      actor: entry.actor,
      action: entry.action,
      target: entry.target,
      ...(entry.metadata
        ? { metadata: entry.metadata as Prisma.InputJsonValue }
        : {}),
      createdAt: new Date(entry.at),
    },
  });
}

export async function listAdminAudit(limit = 200): Promise<AdminAuditRecord[]> {
  const safeLimit = Math.min(1000, Math.max(1, limit));
  if (!(await ready())) return memListAdminAudit(safeLimit);
  const rows = await getPrisma().adminAuditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: safeLimit,
  });
  return rows.map((row) => ({
    id: row.id,
    at: row.createdAt.toISOString(),
    actor: row.actor,
    action: row.action,
    target: row.target,
    metadata:
      (row.metadata as Record<string, unknown> | null) ?? undefined,
  }));
}
