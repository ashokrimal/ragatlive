import type { BloodBank } from "@/data/blood-banks";
import { DEFAULT_COUNTRY_CODE, getActiveCountryPack } from "@/data/countries";
import { getPool, ready } from "../client";
import {
  memAddBloodBank,
  memApproveBloodBank,
  memListBloodBanks,
} from "../memory";

interface BloodBankRow {
  id: string;
  name: string;
  district: string;
  city: string;
  address: string;
  phone: string;
  phone_alt: string | null;
  hours: string | null;
  lat: number | null;
  lng: number | null;
  status: "PENDING" | "APPROVED";
  country_code?: string | null;
  submitted_at: Date;
  reviewed_at: Date | null;
}

export function mapBloodBank(row: BloodBankRow): BloodBank {
  return {
    id: row.id,
    name: row.name,
    district: row.district,
    city: row.city,
    address: row.address,
    phone: row.phone,
    phoneAlt: row.phone_alt ?? undefined,
    hours: row.hours ?? undefined,
    lat: row.lat ?? 0,
    lng: row.lng ?? 0,
    source: "Community submission",
    checkedOn: row.reviewed_at
      ? row.reviewed_at.toISOString().slice(0, 7)
      : row.submitted_at.toISOString().slice(0, 7),
    community: true,
    countryCode: row.country_code ?? DEFAULT_COUNTRY_CODE,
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
  const { rows } = await getPool().query<BloodBankRow>(
    `SELECT * FROM blood_banks WHERE status = 'APPROVED' ORDER BY lower(district), lower(name)`,
  );
  return rows.map(mapBloodBank);
}

export async function listPendingBloodBanks(): Promise<BloodBank[]> {
  if (!(await ready())) {
    return memListBloodBanks().filter((b) => b.status === "PENDING").map(mapMemory);
  }
  const { rows } = await getPool().query<BloodBankRow>(
    `SELECT * FROM blood_banks WHERE status = 'PENDING' ORDER BY submitted_at ASC`,
  );
  return rows.map(mapBloodBank);
}

export async function addPendingBloodBank(
  input: BloodBankInput,
): Promise<BloodBank> {
  if (!(await ready())) return mapMemory(memAddBloodBank(input));
  const { rows } = await getPool().query<BloodBankRow>(
    `INSERT INTO blood_banks (id, name, district, city, address, phone, phone_alt, hours, country_code)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      input.name.trim(),
      input.district.trim(),
      input.city.trim(),
      input.address.trim(),
      input.phone.trim(),
      input.phoneAlt?.trim() || null,
      input.hours?.trim() || null,
      input.countryCode ?? getActiveCountryPack().code,
    ],
  );
  return mapBloodBank(rows[0]);
}

export async function approveBloodBank(id: string): Promise<boolean> {
  if (!(await ready())) return memApproveBloodBank(id);
  const { rowCount } = await getPool().query(
    `UPDATE blood_banks SET status = 'APPROVED', reviewed_at = now()
      WHERE id = $1::uuid AND status = 'PENDING'`,
    [id],
  );
  return (rowCount ?? 0) > 0;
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
