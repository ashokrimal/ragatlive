import { COMPATIBLE_DONORS } from "@/shared/blood-logic";
import type { BloodGroup, BloodRequest } from "@/shared/types";
import { ready, iso } from "../client";
import { getPrisma } from "../prisma";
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
  const unitsAvailable = Math.max(0, Math.round(input.unitsAvailable));
  const source = input.source ?? null;
  const updatedAt = new Date();
  await getPrisma().bloodBankStock.upsert({
    where: {
      bankId_bloodGroup: { bankId: input.bankId, bloodGroup: input.bloodGroup },
    },
    create: {
      id: makeId(),
      bankId: input.bankId,
      bloodGroup: input.bloodGroup,
      unitsAvailable,
      source,
      updatedAt,
    },
    update: { unitsAvailable, source, updatedAt },
  });
}

export async function listBloodBankStock(): Promise<
  Array<{ bankId: string; bloodGroup: BloodGroup; unitsAvailable: number; source: string | null; updatedAt: string; fallbackCount: number; fulfilledCount: number; reservedUnits: number }>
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
      reservedUnits: s.reservedUnits ?? 0,
    }));
  }
  const rows = await getPrisma().bloodBankStock.findMany({
    orderBy: { updatedAt: "desc" },
  });
  return rows.map((r) => ({
    bankId: r.bankId,
    bloodGroup: r.bloodGroup as BloodGroup,
    unitsAvailable: r.unitsAvailable,
    source: r.source,
    updatedAt: iso(r.updatedAt),
    fallbackCount: r.fallbackCount ?? 0,
    fulfilledCount: r.fulfilledCount ?? 0,
    reservedUnits: r.reservedUnits ?? 0,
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

  const rows = await getPrisma().bloodBankStock.findMany({
    where: {
      unitsAvailable: { gt: 0 },
      bloodGroup: { in: compatible },
      bank: { status: "APPROVED", district: input.district },
    },
    include: { bank: true },
  });
  return rows
    .map((r) => ({
      bankId: r.bank.id,
      bankName: r.bank.name,
      district: r.bank.district,
      city: r.bank.city,
      phone: r.bank.phone,
      bloodGroup: r.bloodGroup as BloodGroup,
      unitsAvailable: r.unitsAvailable,
      source: r.source,
      updatedAt: iso(r.updatedAt),
      fallbackCount: r.fallbackCount ?? 0,
      fulfilledCount: r.fulfilledCount ?? 0,
    }))
    .sort((a, b) => {
      const diff = bloodBankReliabilityScore(b) - bloodBankReliabilityScore(a);
      if (diff !== 0) return diff;
      const updated = b.updatedAt.localeCompare(a.updatedAt);
      if (updated !== 0) return updated;
      return a.bankName < b.bankName ? -1 : a.bankName > b.bankName ? 1 : 0;
    });
}

export async function recordBloodBankFallback(
  bankId: string,
  bloodGroup: BloodGroup,
): Promise<void> {
  if (!(await ready())) {
    memRecordBloodBankFallback(bankId, bloodGroup);
    return;
  }
  await getPrisma().bloodBankStock.updateMany({
    where: { bankId, bloodGroup },
    data: { fallbackCount: { increment: 1 } },
  });
}

export async function recordBloodBankFulfillment(
  bankId: string,
  bloodGroup: BloodGroup,
): Promise<void> {
  if (!(await ready())) {
    memRecordBloodBankFulfillment(bankId, bloodGroup);
    return;
  }
  await getPrisma().bloodBankStock.updateMany({
    where: { bankId, bloodGroup },
    data: { fulfilledCount: { increment: 1 } },
  });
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
    memReleaseBankStockReservation(code);
    return memRecordRequestFulfilledBank({ ...input, code });
  }
  await releaseBankStockReservation(code).catch(() => undefined);
  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    const bank = await tx.bloodBank.findUnique({
      where: { id: input.bankId },
      select: { status: true, district: true },
    });
    if (!bank || bank.status !== "APPROVED") return false;
    const request = await tx.bloodRequest.findFirst({
      where: {
        shortCode: { equals: code, mode: "insensitive" },
        district: bank.district,
      },
      select: {
        id: true,
        bloodGroup: true,
        unitsNeeded: true,
        status: true,
        outcome: true,
        fulfilledBankId: true,
        fulfilledBankGroup: true,
        fulfilledBankUnits: true,
        bankCreditedAt: true,
      },
    });
    if (!request) return false;
    if (input.unitsUsed > request.unitsNeeded) return false;
    const compatible = COMPATIBLE_DONORS[request.bloodGroup as BloodGroup] ?? [];
    if (!compatible.includes(input.bloodGroup)) return false;
    const stock = await tx.bloodBankStock.findUnique({
      where: {
        bankId_bloodGroup: { bankId: input.bankId, bloodGroup: input.bloodGroup },
      },
      select: { id: true, unitsAvailable: true },
    });
    if (!stock) return false;
    const same =
      request.fulfilledBankId === input.bankId &&
      request.fulfilledBankGroup === input.bloodGroup;
    const eligible = isFulfilledOrArranged(request.status, request.outcome);
    const oldUnits = request.fulfilledBankUnits ?? 0;
    const credited = Boolean(request.bankCreditedAt);
    if (same) {
      const restored = credited ? oldUnits : 0;
      if (stock.unitsAvailable + restored < input.unitsUsed) return false;
      if (credited) {
        await tx.bloodBankStock.update({
          where: { id: stock.id },
          data: { unitsAvailable: stock.unitsAvailable + oldUnits - input.unitsUsed },
        });
        await tx.bloodRequest.update({
          where: { id: request.id },
          data: { fulfilledBankUnits: input.unitsUsed },
        });
      } else if (eligible) {
        await tx.bloodBankStock.update({
          where: { id: stock.id },
          data: {
            fulfilledCount: { increment: 1 },
            unitsAvailable: { decrement: input.unitsUsed },
          },
        });
        await tx.bloodRequest.update({
          where: { id: request.id },
          data: {
            fulfilledBankUnits: input.unitsUsed,
            bankCreditedAt: new Date(),
          },
        });
      } else {
        await tx.bloodRequest.update({
          where: { id: request.id },
          data: { fulfilledBankUnits: input.unitsUsed },
        });
      }
    } else {
      if (stock.unitsAvailable < input.unitsUsed) return false;
      if (
        credited &&
        request.fulfilledBankId &&
        request.fulfilledBankGroup
      ) {
        const oldStock = await tx.bloodBankStock.findUnique({
          where: {
            bankId_bloodGroup: {
              bankId: request.fulfilledBankId,
              bloodGroup: request.fulfilledBankGroup,
            },
          },
          select: { id: true, fulfilledCount: true, unitsAvailable: true },
        });
        if (oldStock) {
          await tx.bloodBankStock.update({
            where: { id: oldStock.id },
            data: {
              fulfilledCount: Math.max(0, oldStock.fulfilledCount - 1),
              unitsAvailable: oldStock.unitsAvailable + oldUnits,
            },
          });
        }
      }
      await tx.bloodRequest.update({
        where: { id: request.id },
        data: {
          fulfilledBankId: input.bankId,
          fulfilledBankGroup: input.bloodGroup,
          fulfilledBankUnits: input.unitsUsed,
          bankCreditedAt: eligible ? new Date() : null,
        },
      });
      if (eligible) {
        await tx.bloodBankStock.update({
          where: { id: stock.id },
          data: {
            fulfilledCount: { increment: 1 },
            unitsAvailable: { decrement: input.unitsUsed },
          },
        });
      }
    }
    return true;
  });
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
  const prisma = getPrisma();
  await prisma.$transaction(async (tx) => {
    const request = await tx.bloodRequest.findFirst({
      where: {
        shortCode: { equals: normalized, mode: "insensitive" },
        fulfilledBankId: { not: null },
        fulfilledBankGroup: { not: null },
        bankCreditedAt: null,
        OR: [{ status: "FULFILLED" }, { outcome: "ARRANGED" }],
      },
      select: {
        id: true,
        fulfilledBankId: true,
        fulfilledBankGroup: true,
        fulfilledBankUnits: true,
      },
    });
    if (!request || !request.fulfilledBankId || !request.fulfilledBankGroup) {
      return;
    }
    const claimed = await tx.bloodRequest.updateMany({
      where: { id: request.id, bankCreditedAt: null },
      data: { bankCreditedAt: new Date() },
    });
    if (claimed.count === 0) return;
    const unitsUsed = request.fulfilledBankUnits ?? 0;
    const stock = await tx.bloodBankStock.findUnique({
      where: {
        bankId_bloodGroup: {
          bankId: request.fulfilledBankId,
          bloodGroup: request.fulfilledBankGroup,
        },
      },
      select: { id: true, unitsAvailable: true },
    });
    if (!stock) return;
    await tx.bloodBankStock.update({
      where: { id: stock.id },
      data: {
        fulfilledCount: { increment: 1 },
        unitsAvailable: Math.max(0, stock.unitsAvailable - unitsUsed),
      },
    });
  });
}

/** Requests closed as fulfilled or arranged with no bank recorded. */
export async function listRequestsAwaitingFulfilledBank(
  limit = 50,
): Promise<Array<Pick<BloodRequest, "id" | "shortCode" | "bloodGroup" | "unitsNeeded" | "district" | "hospitalName" | "status" | "outcome" | "escalatedAt">>> {
  if (!(await ready())) {
    return memListRequestsAwaitingFulfilledBank(limit);
  }
  const rows = await getPrisma().bloodRequest.findMany({
    where: {
      fulfilledBankId: null,
      OR: [{ status: "FULFILLED" }, { outcome: "ARRANGED" }],
    },
    select: {
      id: true,
      shortCode: true,
      bloodGroup: true,
      unitsNeeded: true,
      district: true,
      hospitalName: true,
      status: true,
      outcome: true,
      escalatedAt: true,
      fulfilledAt: true,
      outcomeAt: true,
      createdAt: true,
    },
  });
  const at = (row: (typeof rows)[number]) =>
    (row.fulfilledAt ?? row.outcomeAt ?? row.escalatedAt ?? row.createdAt).getTime();
  return rows
    .sort((a, b) => at(b) - at(a))
    .slice(0, Math.min(200, Math.max(1, limit)))
    .map((row) => ({
      id: row.id,
      shortCode: row.shortCode,
      bloodGroup: row.bloodGroup as BloodGroup,
      unitsNeeded: row.unitsNeeded,
      district: row.district,
      hospitalName: row.hospitalName,
      status: row.status as BloodRequest["status"],
      outcome: row.outcome as BloodRequest["outcome"],
      escalatedAt: row.escalatedAt ? iso(row.escalatedAt) : null,
    }));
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
  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    const bank = await tx.bloodBank.findUnique({
      where: { id: input.bankId },
      select: { status: true, district: true },
    });
    if (!bank || bank.status !== "APPROVED") return false;
    const request = await tx.bloodRequest.findFirst({
      where: {
        shortCode: { equals: code, mode: "insensitive" },
        district: bank.district,
      },
      select: { id: true, bloodGroup: true, unitsNeeded: true, status: true },
    });
    if (!request || request.status !== "ACTIVE") return false;
    if (input.unitsUsed > request.unitsNeeded) return false;
    const compatible = COMPATIBLE_DONORS[request.bloodGroup as BloodGroup] ?? [];
    if (!compatible.includes(input.bloodGroup)) return false;
    const stock = await tx.bloodBankStock.findUnique({
      where: {
        bankId_bloodGroup: { bankId: input.bankId, bloodGroup: input.bloodGroup },
      },
      select: { id: true, unitsAvailable: true },
    });
    if (!stock || (stock.unitsAvailable ?? 0) < input.unitsUsed) return false;
    await tx.bloodBankStock.update({
      where: { id: stock.id },
      data: {
        unitsAvailable: { decrement: input.unitsUsed },
        reservedUnits: { increment: input.unitsUsed },
      },
    });
    await tx.bloodRequest.update({
      where: { id: request.id },
      data: {
        reservedBankId: input.bankId,
        reservedBankGroup: input.bloodGroup,
        reservedBankUnits: input.unitsUsed,
        bankReservedAt: new Date(),
      },
    });
    return true;
  });
}

export async function releaseBankStockReservation(code: string): Promise<void> {
  if (!(await ready())) {
    memReleaseBankStockReservation(code);
    return;
  }
  const normalized = code.trim().toUpperCase();
  const prisma = getPrisma();
  await prisma.$transaction(async (tx) => {
    const request = await tx.bloodRequest.findFirst({
      where: { shortCode: { equals: normalized, mode: "insensitive" } },
      select: {
        reservedBankId: true,
        reservedBankGroup: true,
        reservedBankUnits: true,
      },
    });
    if (
      request?.reservedBankId &&
      request.reservedBankGroup &&
      request.reservedBankUnits
    ) {
      const stock = await tx.bloodBankStock.findUnique({
        where: {
          bankId_bloodGroup: {
            bankId: request.reservedBankId,
            bloodGroup: request.reservedBankGroup,
          },
        },
        select: { id: true, reservedUnits: true },
      });
      if (stock) {
        await tx.bloodBankStock.update({
          where: { id: stock.id },
          data: {
            unitsAvailable: { increment: request.reservedBankUnits },
            reservedUnits: Math.max(
              0,
              stock.reservedUnits - request.reservedBankUnits,
            ),
          },
        });
      }
    }
    await tx.bloodRequest.updateMany({
      where: { shortCode: { equals: normalized, mode: "insensitive" } },
      data: {
        reservedBankId: null,
        reservedBankGroup: null,
        reservedBankUnits: null,
        bankReservedAt: null,
      },
    });
  });
}
