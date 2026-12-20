import { COMPATIBLE_DONORS } from "@/shared/blood-logic";
import type { BloodGroup } from "@/shared/types";
import { getPool, ready } from "../client";
import { makeId } from "@/shared/utils";
import {
  memListBloodBankStock,
  memListBloodBanks,
  memRecordBloodBankFallback,
  memRecordBloodBankFulfillment,
  memRecordBloodBankFulfillmentForRequest,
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

/**
 * Credit approved blood-bank stock rows that can serve a request outcome.
 * Called when a request becomes FULFILLED or its outcome becomes ARRANGED.
 */
export async function recordBloodBankFulfillmentForRequest(input: {
  district: string;
  bloodGroup: BloodGroup;
}): Promise<void> {
  if (!(await ready())) {
    memRecordBloodBankFulfillmentForRequest(input);
    return;
  }
  const compatible = (COMPATIBLE_DONORS[input.bloodGroup] ?? []) as BloodGroup[];
  if (compatible.length === 0) return;
  await getPool().query(
    `UPDATE blood_bank_stock s
        SET fulfilled_count = s.fulfilled_count + 1
       FROM blood_banks b
      WHERE b.id = s.bank_id
        AND b.status = 'APPROVED'
        AND b.district = $1
        AND s.blood_group = ANY($2::text[])`,
    [input.district, compatible],
  );
}
