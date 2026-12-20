import { getPool, ready, mapRequest, type RequestRow } from "../client";
import { makeId } from "@/shared/utils";
import {
  memDeleteRequestData,
  memExportRequestData,
} from "../memory";
import { releaseBankStockReservation } from "./blood-bank-stock";
import { recordAdminAudit } from "./admin-audit";

// avoid circular import: re-import from specific modules below is not needed;
// recordAdminAudit and releaseBankStockReservation are imported via index.

export async function exportRequestData(code: string): Promise<Record<string, unknown> | null> {
  if (!(await ready())) {
    const r = memExportRequestData(code);
    return r ? (r as unknown as Record<string, unknown>) : null;
  }
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests WHERE upper(short_code) = $1`,
    [code.trim().toUpperCase()],
  );
  return rows[0] ? (mapRequest(rows[0]) as unknown as Record<string, unknown>) : null;
}

export async function deleteRequestData(code: string): Promise<boolean> {
  if (!(await ready())) {
    return memDeleteRequestData(code);
  }
  const normalized = code.trim().toUpperCase();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string; short_code: string }>(
      `SELECT id, short_code FROM blood_requests WHERE upper(short_code) = $1 FOR UPDATE`,
      [normalized],
    );
    const found = rows[0];
    if (!found) {
      await client.query("ROLLBACK");
      return false;
    }
    await releaseBankStockReservation(found.short_code).catch(() => undefined);
    const requestId = found.id;
    await client.query(`DELETE FROM contact_relays WHERE request_id = $1::uuid`, [requestId]);
    await client.query(`DELETE FROM donor_alerts WHERE request_id = $1::uuid`, [requestId]);
    await client.query(`DELETE FROM donor_offers WHERE request_id = $1::uuid`, [requestId]);
    await client.query(`DELETE FROM abuse_reports WHERE request_id = $1::uuid`, [requestId]);
    await client.query(`DELETE FROM blood_requests WHERE id = $1::uuid`, [requestId]);
    await client.query("COMMIT");
    await recordAdminAudit({
      at: new Date().toISOString(),
      actor: "requester",
      action: "requester_data_deleted",
      target: found.short_code,
      metadata: { requestId },
    }).catch(() => undefined);
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}