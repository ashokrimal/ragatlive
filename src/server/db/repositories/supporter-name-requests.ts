import { getPool, ready } from "../client";
import {
  memAddSupporterNameRequest,
  memDoneSupporterNameRequest,
  memListSupporterNameRequests,
} from "../memory";

/**
 * Requests from the /support page to change or remove a public name on the
 * supporter wall. They stay PENDING until the owner acts on the wall and marks
 * the request DONE through `/api/admin/supporter-name-requests`.
 */

export type SupporterNameRequestStatus = "PENDING" | "DONE";

export interface SupporterNameRequestInput {
  currentName: string;
  newName?: string | null;
  reason?: string | null;
}

export interface SupporterNameRequest {
  id: string;
  currentName: string;
  newName: string | null;
  reason: string | null;
  status: SupporterNameRequestStatus;
  createdAt: string;
  reviewedAt: string | null;
}

interface SupporterNameRequestRow {
  id: string;
  current_name: string;
  new_name: string | null;
  reason: string | null;
  status: string;
  created_at: Date;
  reviewed_at: Date | null;
}

const SELECT_COLUMNS = `id, current_name, new_name, reason, status, created_at, reviewed_at`;

function mapRow(row: SupporterNameRequestRow): SupporterNameRequest {
  return {
    id: row.id,
    currentName: row.current_name,
    newName: row.new_name,
    reason: row.reason,
    status: row.status as SupporterNameRequestStatus,
    createdAt: new Date(row.created_at).toISOString(),
    reviewedAt: row.reviewed_at ? new Date(row.reviewed_at).toISOString() : null,
  };
}

export async function addSupporterNameRequest(
  input: SupporterNameRequestInput,
): Promise<SupporterNameRequest> {
  const currentName = input.currentName.trim();
  const newName = input.newName?.trim() || null;
  const reason = input.reason?.trim() || null;
  if (!(await ready())) {
    return memAddSupporterNameRequest({ currentName, newName, reason });
  }
  const { rows } = await getPool().query<SupporterNameRequestRow>(
    `INSERT INTO supporter_name_requests (id, current_name, new_name, reason)
     VALUES (gen_random_uuid(), $1, $2, $3)
     RETURNING ${SELECT_COLUMNS}`,
    [currentName, newName, reason],
  );
  return mapRow(rows[0]);
}

export async function listSupporterNameRequests(
  status?: SupporterNameRequestStatus,
): Promise<SupporterNameRequest[]> {
  if (!(await ready())) {
    return memListSupporterNameRequests(status);
  }
  const { rows } = await getPool().query<SupporterNameRequestRow>(
    status
      ? `SELECT ${SELECT_COLUMNS} FROM supporter_name_requests
          WHERE status = $1 ORDER BY created_at DESC`
      : `SELECT ${SELECT_COLUMNS} FROM supporter_name_requests
          ORDER BY created_at DESC`,
    status ? [status] : [],
  );
  return rows.map(mapRow);
}

export async function doneSupporterNameRequest(id: string): Promise<boolean> {
  if (!(await ready())) return memDoneSupporterNameRequest(id);
  const { rowCount } = await getPool().query(
    `UPDATE supporter_name_requests SET status = 'DONE', reviewed_at = now()
      WHERE id::text = $1 AND status = 'PENDING'`,
    [id],
  );
  return (rowCount ?? 0) > 0;
}
