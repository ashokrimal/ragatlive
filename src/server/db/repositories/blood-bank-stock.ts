import { COMPATIBLE_DONORS } from "@/shared/blood-logic";
import type { BloodGroup, BloodRequest } from "@/shared/types";
import { getPool, ready, mapRequest, type RequestRow } from "../client";
import { makeId } from "@/shared/utils";
import {
  memCreditRecordedBloodBankForRequest,
  memListBloodBankStock,
  memListBloodBanks,
  memListRequestsAwaitingFulfilledBank,
  memRecordBloodBankFallback,
  memRecordBloodBankFulfillment,
  memRecordRequestFulfilledBank,
  memReleaseBankStockReservation,
  memReserveBankStock,
  memUpsertBloodBankStock,
} from "../memory";

export interface BankStockMatch {
  bankId: string;
  bankName: string;
  district: string;
  city: string;
  phone: string;
  bloodGroup: BloodGroup;
  unitsAvailable: number;
  source: string | null;
  updatedAt: string;
  fallbackCount: number;
  fulfilledCount: number;
}

export function bloodBankReliabilityScore(input: {
  fulfilledCount?: number | null;
  fallbackCount?: number | null;
}): number {
  const fulfilled = Math.max(0, input.fulfilledCount ?? 0);
  const fallback = Math.max(0, input.fallbackCount ?? 0);
  return (fulfilled + 1) / (fallback + 2);
}

export async function upsertBloodBankStock(input: {
  bankId: string;
  bloodGroup: BloodGroup;
  unitsAvailable: number;
  source?: string | null;
}): Promise<void> {
  if (!(await ready())) {
    memUpsertBloodBankStock(input);
    return;
  }
  await getPool().query(
    `INSERT INTO blood_bank_stock (id, bank_id, blood_group, units_available, source, updated_at)
     VALUES ($1::uuid, $2::uuid, $3, $4, $5, now())
     ON CONFLICT (bank_id, blood_group) DO UPDATE SET
       units_available = EXCLUDED.units_available,
       source = EXCLUDED.source,
       updated_at = now()`,
    [makeId(), input.bankId, input.bloodGroup, Math.max(0, Math.round(input.unitsAvailable)), input.source ?? null],
  );
}

export async function listBloodBankStock(): Promise<
  Array<{ bankId: string; bloodGroup: BloodGroup; unitsAvailable: number; source: string | null; updatedAt: string; fallbackCount: number; fulfilledCount: number }>
> {
  if (!(await ready())) {
    return memListBloodBankStock().map((s) => ({
      bankId: s.bankId,
      bloodGroup: s.bloodGroup as BloodGroup,
      unitsAvailable: s.unitsAvailable,
      source: s.source,
      updatedAt: s.updatedAt,
      fallbackCount: s.fallbackCount ?? 0,
      fulfilledCount: s.fulfilledCount ?? 0,
    }));
  }
  const { rows } = await getPool().query<{
    bank_id: string;
    blood_group: BloodGroup;
    units_available: number;
    source: string | null;
    updated_at: Date;
    fallback_count: number;
    fulfilled_count: number;
  }>(
    `SELECT bank_id, blood_group, units_available, source, updated_at, fallback_count, fulfilled_count
       FROM blood_bank_stock ORDER BY updated_at DESC`,
  );
  return rows.map((r) => ({
    bankId: r.bank_id,
    bloodGroup: r.blood_group,
    unitsAvailable: r.units_available,
    source: r.source,
    updatedAt: r.updated_at.toISOString(),
    fallbackCount: r.fallback_count ?? 0,
    fulfilledCount: r.fulfilled_count ?? 0,
  }));
}

export async function listMatchingBloodBankStock(input: {
  district: string;
  bloodGroup: BloodGroup;
}): Promise<BankStockMatch[]> {
  const compatible = (COMPATIBLE_DONORS[input.bloodGroup] ?? []) as BloodGroup[];
  if (compatible.length === 0) return [];

  if (!(await ready())) {
    const banks = new Map(
      memListBloodBanks()
        .filter((b) => b.status === "APPROVED" && b.district === input.district)
        .map((b) => [b.id, b]),
    );
    return memListBloodBankStock()
      .filter(
        (s) =>
          s.unitsAvailable > 0 &&
          compatible.includes(s.bloodGroup as BloodGroup) &&
          banks.has(s.bankId),
      )
      .map((s) => {
        const bank = banks.get(s.bankId)!;
        return {
          bankId: bank.id,
          bankName: bank.name,
          district: bank.district,
          city: bank.city,
          phone: bank.phone,
          bloodGroup: s.bloodGroup as BloodGroup,
          unitsAvailable: s.unitsAvailable,
          source: s.source,
          updatedAt: s.updatedAt,
          fallbackCount: s.fallbackCount ?? 0,
          fulfilledCount: s.fulfilledCount ?? 0,
        };
      })
      .sort((a, b) => {
        const diff = bloodBankReliabilityScore(b) - bloodBankReliabilityScore(a);
        return diff !== 0 ? diff : b.updatedAt.localeCompare(a.updatedAt);
      });
  }

  const { rows } = await getPool().query<{
    bank_id: string;
    bank_name: string;
    district: string;
    city: string;
    phone: string;
    blood_group: BloodGroup;
    units_available: number;
    source: string | null;
    updated_at: Date;
    fallback_count: number;
    fulfilled_count: number;
  }>(
    `SELECT b.id AS bank_id, b.name AS bank_name, b.district, b.city, b.phone,
            s.blood_group, s.units_available, s.source, s.updated_at,
            s.fallback_count, s.fulfilled_count
       FROM blood_bank_stock s
       JOIN blood_banks b ON b.id = s.bank_id
      WHERE b.status = 'APPROVED'
        AND b.district = $1
        AND s.units_available > 0
        AND s.blood_group = ANY($2::text[])
      ORDER BY ((s.fulfilled_count + 1.0) / (s.fallback_count + 2.0)) DESC, s.updated_at DESC, b.name ASC`,
    [input.district, compatible],
  );
  return rows.map((r) => ({
    bankId: r.bank_id,
    bankName: r.bank_name,
    district: r.district,
    city: r.city,
    phone: r.phone,
    bloodGroup: r.blood_group,
    unitsAvailable: r.units_available,
    source: r.source,
    updatedAt: r.updated_at.toISOString(),
    fallbackCount: r.fallback_count ?? 0,
    fulfilledCount: r.fulfilled_count ?? 0,
  }));
}

export async function recordBloodBankFallback(
  bankId: string,
  bloodGroup: BloodGroup,
): Promise<void> {
  if (!(await ready())) {
    memRecordBloodBankFallback(bankId, bloodGroup);
    return;
  }
  await getPool().query(
    `UPDATE blood_bank_stock
        SET fallback_count = fallback_count + 1
      WHERE bank_id = $1::uuid
        AND blood_group = $2`,
    [bankId, bloodGroup],
  );
}

export async function recordBloodBankFulfillment(
  bankId: string,
  bloodGroup: BloodGroup,
): Promise<void> {
  if (!(await ready())) {
    memRecordBloodBankFulfillment(bankId, bloodGroup);
    return;
  }
  await getPool().query(
    `UPDATE blood_bank_stock
        SET fulfilled_count = fulfilled_count + 1
      WHERE bank_id = $1::uuid
        AND blood_group = $2`,
    [bankId, bloodGroup],
  );
}

function isFulfilledOrArranged(
  status: string,
  outcome: string | null | undefined,
): boolean {
  return status === "FULFILLED" || outcome === "ARRANGED";
}

/**
 * Record the blood bank, stock group and units that fulfilled a request.
 * Credits only that stock row once and reduces its available units in the same
 * save. Changing the selection moves the credit and restores old units.
 */
export async function recordRequestFulfilledBank(input: {
  code: string;
  bankId: string;
  bloodGroup: BloodGroup;
  unitsUsed: number;
}): Promise<boolean> {
  const code = input.code.trim().toUpperCase();
  if (!code || !input.bankId) return false;
  if (!Number.isInteger(input.unitsUsed) || input.unitsUsed < 1) return false;
  if (!(await ready())) {
    return memRecordRequestFulfilledBank({ ...input, code });
  }
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{
      id: string;
      blood_group: BloodGroup;
      units_needed: number;
      status: string;
      outcome: string | null;
      fulfilled_bank_id: string | null;
      fulfilled_bank_group: BloodGroup | null;
      fulfilled_bank_units: number | null;
      bank_credited_at: Date | null;
      reserved_bank_id: string | null;
      reserved_bank_group: BloodGroup | null;
      reserved_bank_units: number | null;
    }>(
      `SELECT br.id, br.blood_group, br.units_needed, br.status, br.outcome,
              br.fulfilled_bank_id, br.fulfilled_bank_group,
              br.fulfilled_bank_units, br.bank_credited_at,
              br.reserved_bank_id, br.reserved_bank_group,
              br.reserved_bank_units
         FROM blood_requests br
         JOIN blood_banks b ON b.id = $2::uuid
        WHERE upper(br.short_code) = $1
          AND b.status = 'APPROVED'
          AND b.district = br.district
        FOR UPDATE OF br`,
      [code, input.bankId],
    );
    const request = rows[0];
    if (!request) {
      await client.query("ROLLBACK");
      return false;
    }
    if (input.unitsUsed > request.units_needed) {
      await client.query("ROLLBACK");
      return false;
    }
    const compatible = COMPATIBLE_DONORS[request.blood_group] ?? [];
    if (!compatible.includes(input.bloodGroup)) {
      await client.query("ROLLBACK");
      return false;
    }
    const stock = await client.query<{ units_available: number }>(
      `SELECT units_available FROM blood_bank_stock
        WHERE bank_id = $1::uuid AND blood_group = $2
        FOR UPDATE`,
      [input.bankId, input.bloodGroup],
    );
    const newStock = stock.rows[0];
    if (!newStock) {
      await client.query("ROLLBACK");
      return false;
    }
    const same =
      request.fulfilled_bank_id === input.bankId &&
      request.fulfilled_bank_group === input.bloodGroup;
    const reservedSame =
      request.reserved_bank_id === input.bankId &&
      request.reserved_bank_group === input.bloodGroup;
    const eligible = isFulfilledOrArranged(request.status, request.outcome);
    const oldUnits = request.fulfilled_bank_units ?? 0;
    const credited = Boolean(request.bank_credited_at);
    if (same) {
      const restored = credited ? oldUnits : 0;
      if (newStock.units_available + restored < input.unitsUsed) {
        await client.query("ROLLBACK");
        return false;
      }
      if (credited) {
        await client.query(
          `UPDATE blood_bank_stock
              SET units_available = units_available + $3::int - $4::int
            WHERE bank_id = $1::uuid AND blood_group = $2`,
          [input.bankId, input.bloodGroup, oldUnits, input.unitsUsed],
        );
        await client.query(
          `UPDATE blood_requests SET fulfilled_bank_units = $2 WHERE id = $1::uuid`,
          [request.id, input.unitsUsed],
        );
      } else if (eligible) {
        if (reservedSame) {
          await client.query(
            `UPDATE blood_bank_stock
                SET fulfilled_count = fulfilled_count + 1,
                    reserved_units = GREATEST(0, reserved_units - $3::int)
              WHERE bank_id = $1::uuid AND blood_group = $2`,
            [input.bankId, input.bloodGroup, input.unitsUsed],
          );
        } else {
          await client.query(
            `UPDATE blood_bank_stock
                SET fulfilled_count = fulfilled_count + 1,
                    units_available = units_available - $3::int
              WHERE bank_id = $1::uuid AND blood_group = $2`,
            [input.bankId, input.bloodGroup, input.unitsUsed],
          );
        }
        await client.query(
          `UPDATE blood_requests
              SET fulfilled_bank_units = $2, bank_credited_at = now(),
                  reserved_bank_id = CASE WHEN $3::boolean THEN NULL ELSE reserved_bank_id END,
                  reserved_bank_group = CASE WHEN $3::boolean THEN NULL ELSE reserved_bank_group END,
                  reserved_bank_units = CASE WHEN $3::boolean THEN NULL ELSE reserved_bank_units END,
                  bank_reserved_at = CASE WHEN $3::boolean THEN NULL ELSE bank_reserved_at END
            WHERE id = $1::uuid`,
          [request.id, input.unitsUsed, reservedSame],
        );
      } else {
        await client.query(
          `UPDATE blood_requests SET fulfilled_bank_units = $2 WHERE id = $1::uuid`,
          [request.id, input.unitsUsed],
        );
      }
    } else {
      if (newStock.units_available < input.unitsUsed) {
        await client.query("ROLLBACK");
        return false;
      }
      const oldReservedSame =
        request.reserved_bank_id === request.fulfilled_bank_id &&
        request.reserved_bank_group === request.fulfilled_bank_group;
      if (credited && request.fulfilled_bank_id && request.fulfilled_bank_group) {
        await client.query(
          `UPDATE blood_bank_stock
              SET fulfilled_count = GREATEST(0, fulfilled_count - 1),
                  units_available = units_available + $3::int,
                  reserved_units = CASE WHEN $4::boolean THEN GREATEST(0, reserved_units - $5::int) ELSE reserved_units END
            WHERE bank_id = $1::uuid AND blood_group = $2`,
          [
            request.fulfilled_bank_id,
            request.fulfilled_bank_group,
            oldUnits,
            oldReservedSame,
            oldUnits,
          ],
        );
      }
      await client.query(
        `UPDATE blood_requests
            SET fulfilled_bank_id = $2::uuid,
                fulfilled_bank_group = $3,
                fulfilled_bank_units = $4::int,
                bank_credited_at = CASE WHEN $5::boolean THEN now() ELSE NULL END,
                reserved_bank_id = CASE WHEN $6::boolean THEN NULL ELSE reserved_bank_id END,
                reserved_bank_group = CASE WHEN $6::boolean THEN NULL ELSE reserved_bank_group END,
                reserved_bank_units = CASE WHEN $6::boolean THEN NULL ELSE reserved_bank_units END,
                bank_reserved_at = CASE WHEN $6::boolean THEN NULL ELSE bank_reserved_at END
          WHERE id = $1::uuid`,
        [request.id, input.bankId, input.bloodGroup, input.unitsUsed, eligible, reservedSame],
      );
      // release old reservation if bank changed
      if (
        request.reserved_bank_id &&
        request.reserved_bank_id !== input.bankId
      ) {
        await client.query(
          `UPDATE blood_bank_stock
              SET reserved_units = GREATEST(0, reserved_units - $3::int),
                  units_available = units_available + $3::int
            WHERE bank_id = $1::uuid AND blood_group = $2`,
          [
            request.reserved_bank_id,
            request.reserved_bank_group,
            request.reserved_bank_units ?? 0,
          ],
        );
        await client.query(
          `UPDATE blood_requests
              SET reserved_bank_id = NULL,
                  reserved_bank_group = NULL,
                  reserved_bank_units = NULL,
                  bank_reserved_at = NULL
            WHERE id = $1::uuid AND reserved_bank_id = $2::uuid`,
          [request.id, request.reserved_bank_id],
        );
      }
      if (eligible) {
        if (reservedSame) {
          await client.query(
            `UPDATE blood_bank_stock
                SET fulfilled_count = fulfilled_count + 1,
                    reserved_units = GREATEST(0, reserved_units - $3::int)
              WHERE bank_id = $1::uuid AND blood_group = $2`,
            [input.bankId, input.bloodGroup, input.unitsUsed],
          );
        } else {
          await client.query(
            `UPDATE blood_bank_stock
                SET fulfilled_count = fulfilled_count + 1,
                    units_available = units_available - $3::int
              WHERE bank_id = $1::uuid AND blood_group = $2`,
            [input.bankId, input.bloodGroup, input.unitsUsed],
          );
        }
      }
    }
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Credit the bank recorded on a request, once, when the request becomes
 * FULFILLED or its outcome becomes ARRANGED. No bank recorded means no credit.
 */
export async function creditRecordedBloodBankForRequest(
  code: string,
): Promise<void> {
  const normalized = code.trim().toUpperCase();
  if (!(await ready())) {
    memCreditRecordedBloodBankForRequest(normalized);
    return;
  }
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{
      fulfilled_bank_id: string;
      fulfilled_bank_group: BloodGroup;
      fulfilled_bank_units: number | null;
      reserved_bank_id: string | null;
      reserved_bank_group: BloodGroup | null;
    }>(
      `SELECT fulfilled_bank_id, fulfilled_bank_group, fulfilled_bank_units,
              reserved_bank_id, reserved_bank_group
         FROM blood_requests
        WHERE upper(short_code) = $1
          AND fulfilled_bank_id IS NOT NULL
          AND fulfilled_bank_group IS NOT NULL
          AND bank_credited_at IS NULL
          AND (status = 'FULFILLED' OR outcome = 'ARRANGED')
        FOR UPDATE`,
      [normalized],
    );
    const r = rows[0];
    if (!r) {
      await client.query("ROLLBACK");
      return;
    }
    const unitsUsed = r.fulfilled_bank_units ?? 0;
    const reservedSame =
      r.reserved_bank_id === r.fulfilled_bank_id &&
      r.reserved_bank_group === r.fulfilled_bank_group;
    await client.query(
      `UPDATE blood_requests
          SET bank_credited_at = now(),
              reserved_bank_id = CASE WHEN $2::boolean THEN NULL ELSE reserved_bank_id END,
              reserved_bank_group = CASE WHEN $2::boolean THEN NULL ELSE reserved_bank_group END,
              reserved_bank_units = CASE WHEN $2::boolean THEN NULL ELSE reserved_bank_units END,
              bank_reserved_at = CASE WHEN $2::boolean THEN NULL ELSE bank_reserved_at END
        WHERE upper(short_code) = $1`,
      [normalized, reservedSame],
    );
    if (reservedSame) {
      await client.query(
        `UPDATE blood_bank_stock
            SET fulfilled_count = fulfilled_count + 1,
                reserved_units = GREATEST(0, reserved_units - $3::int)
          WHERE bank_id = $1::uuid AND blood_group = $2`,
        [r.fulfilled_bank_id, r.fulfilled_bank_group, unitsUsed],
      );
    } else {
      await client.query(
        `UPDATE blood_bank_stock
            SET fulfilled_count = fulfilled_count + 1,
                units_available = GREATEST(0, units_available - $3::int)
          WHERE bank_id = $1::uuid AND blood_group = $2`,
        [r.fulfilled_bank_id, r.fulfilled_bank_group, unitsUsed],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** Requests closed as fulfilled or arranged with no bank recorded. */
export async function listRequestsAwaitingFulfilledBank(
  limit = 50,
): Promise<Array<Pick<BloodRequest, "id" | "shortCode" | "bloodGroup" | "unitsNeeded" | "district" | "hospitalName" | "status" | "outcome" | "escalatedAt">>> {
  if (!(await ready())) {
    return memListRequestsAwaitingFulfilledBank(limit);
  }
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests
      WHERE fulfilled_bank_id IS NULL
        AND (status = 'FULFILLED' OR outcome = 'ARRANGED')
      ORDER BY COALESCE(fulfilled_at, outcome_at, escalated_at, created_at) DESC
      LIMIT $1`,
    [Math.min(200, Math.max(1, limit))],
  );
  return rows.map(mapRequest);
}

export async function reserveBankStock(input: {
  code: string;
  bankId: string;
  bloodGroup: BloodGroup;
  unitsUsed: number;
}): Promise<boolean> {
  if (!(await ready())) {
    return memReserveBankStock({
      code: input.code,
      bankId: input.bankId,
      bloodGroup: input.bloodGroup,
      unitsUsed: input.unitsUsed,
    });
  }
  const code = input.code.trim().toUpperCase();
  if (!code || !input.bankId) return false;
  if (!Number.isInteger(input.unitsUsed) || input.unitsUsed < 1) return false;
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{
      id: string;
      district: string;
      blood_group: BloodGroup;
      units_needed: number;
      status: string;
    }>(
      `SELECT br.id, br.district, br.blood_group, br.units_needed, br.status
         FROM blood_requests br
         JOIN blood_banks b ON b.id = $2::uuid
        WHERE upper(br.short_code) = $1
          AND b.status = 'APPROVED'
          AND b.district = br.district
        FOR UPDATE OF br`,
      [code, input.bankId],
    );
    const request = rows[0];
    if (!request || request.status !== "ACTIVE") {
      await client.query("ROLLBACK");
      return false;
    }
    if (input.unitsUsed > request.units_needed) {
      await client.query("ROLLBACK");
      return false;
    }
    const compatible = COMPATIBLE_DONORS[request.blood_group] ?? [];
    if (!compatible.includes(input.bloodGroup)) {
      await client.query("ROLLBACK");
      return false;
    }
    const stock = await client.query<{ units_available: number }>(
      `SELECT units_available FROM blood_bank_stock
        WHERE bank_id = $1::uuid AND blood_group = $2
        FOR UPDATE`,
      [input.bankId, input.bloodGroup],
    );
    const row = stock.rows[0];
    if (!row || (row.units_available ?? 0) < input.unitsUsed) {
      await client.query("ROLLBACK");
      return false;
    }
    await client.query(
      `UPDATE blood_bank_stock
          SET units_available = units_available - $3::int,
              reserved_units = reserved_units + $3::int
        WHERE bank_id = $1::uuid AND blood_group = $2`,
      [input.bankId, input.bloodGroup, input.unitsUsed],
    );
    await client.query(
      `UPDATE blood_requests
          SET reserved_bank_id = $2::uuid,
              reserved_bank_group = $3,
              reserved_bank_units = $4::int,
              bank_reserved_at = now()
        WHERE id = $1::uuid`,
      [request.id, input.bankId, input.bloodGroup, input.unitsUsed],
    );
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function releaseBankStockReservation(code: string): Promise<void> {
  if (!(await ready())) {
    memReleaseBankStockReservation(code);
    return;
  }
  const normalized = code.trim().toUpperCase();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{
      reserved_bank_id: string | null;
      reserved_bank_group: BloodGroup | null;
      reserved_bank_units: number | null;
    }>(
      `SELECT reserved_bank_id, reserved_bank_group, reserved_bank_units
         FROM blood_requests
        WHERE upper(short_code) = $1
        FOR UPDATE`,
      [normalized],
    );
    const r = rows[0];
    if (
      r?.reserved_bank_id &&
      r.reserved_bank_group &&
      r.reserved_bank_units
    ) {
      await client.query(
        `UPDATE blood_bank_stock
            SET units_available = units_available + $3::int,
                reserved_units = GREATEST(0, reserved_units - $3::int)
          WHERE bank_id = $1::uuid AND blood_group = $2`,
        [r.reserved_bank_id, r.reserved_bank_group, r.reserved_bank_units],
      );
    }
    await client.query(
      `UPDATE blood_requests
          SET reserved_bank_id = NULL,
              reserved_bank_group = NULL,
              reserved_bank_units = NULL,
              bank_reserved_at = NULL
        WHERE upper(short_code) = $1`,
      [normalized],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
