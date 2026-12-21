import type { BloodBank } from "@/data/blood-banks";
import type { BloodBank as PrismaBloodBank } from "@/generated/prisma/client";
import { DEFAULT_COUNTRY_CODE, getActiveCountryPack } from "@/data/countries";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId } from "@/shared/utils";
import {
  memAddBloodBank,
  memApproveBloodBank,
  memListBloodBanks,
} from "../memory";

export function mapBloodBank(row: PrismaBloodBank): BloodBank {
  return {
    id: row.id,
    name: row.name,
    district: row.district,
    city: row.city,
    address: row.address,
    phone: row.phone,
    phoneAlt: row.phoneAlt ?? undefined,
    hours: row.hours ?? undefined,
    lat: row.lat ?? 0,
    lng: row.lng ?? 0,
    source: "Community submission",
    checkedOn: row.reviewedAt
      ? row.reviewedAt.toISOString().slice(0, 7)
      : row.submittedAt.toISOString().slice(0, 7),
    community: true,
    countryCode: row.countryCode ?? DEFAULT_COUNTRY_CODE,
  };
}

export interface BloodBankInput {
  name: string;
  district: string;
  city: string;
  address: string;
  phone: string;
  phoneAlt?: string | null;
  hours?: string | null;
  countryCode?: string;
}

export async function listApprovedBloodBanks(): Promise<BloodBank[]> {
  if (!(await ready())) {
    return memListBloodBanks().filter((b) => b.status === "APPROVED").map(mapMemory);
  }
  const rows = await getPrisma().bloodBank.findMany({
    where: { status: "APPROVED" },
    orderBy: [{ district: "asc" }, { name: "asc" }],
  });
  return rows.map(mapBloodBank);
}

export async function listPendingBloodBanks(): Promise<BloodBank[]> {
  if (!(await ready())) {
    return memListBloodBanks().filter((b) => b.status === "PENDING").map(mapMemory);
  }
  const rows = await getPrisma().bloodBank.findMany({
    where: { status: "PENDING" },
    orderBy: { submittedAt: "asc" },
  });
  return rows.map(mapBloodBank);
}

export async function addPendingBloodBank(
  input: BloodBankInput,
): Promise<BloodBank> {
  if (!(await ready())) return mapMemory(memAddBloodBank(input));
  const created = await getPrisma().bloodBank.create({
    data: {
      id: makeId(),
      name: input.name.trim(),
      district: input.district.trim(),
      city: input.city.trim(),
      address: input.address.trim(),
      phone: input.phone.trim(),
      phoneAlt: input.phoneAlt?.trim() || null,
      hours: input.hours?.trim() || null,
      countryCode: input.countryCode ?? getActiveCountryPack().code,
    },
  });
  return mapBloodBank(created);
}

export async function approveBloodBank(id: string): Promise<boolean> {
  if (!(await ready())) return memApproveBloodBank(id);
  const result = await getPrisma().bloodBank.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "APPROVED", reviewedAt: new Date() },
  });
  return result.count > 0;
}

type MemoryBloodBank = {
  id: string;
  status: "PENDING" | "APPROVED";
} & BloodBankInput & {
    submittedAt: string;
    reviewedAt: string | null;
  };

function mapMemory(bank: MemoryBloodBank): BloodBank {
  return {
    id: bank.id,
    name: bank.name,
    district: bank.district,
    city: bank.city,
    address: bank.address,
    phone: bank.phone,
    phoneAlt: bank.phoneAlt ?? undefined,
    hours: bank.hours ?? undefined,
    lat: 0,
    lng: 0,
    source: "Community submission",
    checkedOn: (bank.reviewedAt ?? bank.submittedAt).slice(0, 7),
    community: true,
    countryCode: bank.countryCode ?? DEFAULT_COUNTRY_CODE,
  };
}
