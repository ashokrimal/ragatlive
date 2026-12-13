import { DEFAULT_COUNTRY_CODE, getActiveCountryPack } from "@/data/countries";
import { getPool, ready } from "../client";
import { getPrisma } from "../prisma";
import {
  memAddVerifiedHospital,
  memIsVerifiedHospital,
  memListVerifiedHospitals,
  memRemoveVerifiedHospital,
} from "../memory";

export interface VerifiedHospital {
  id: string;
  name: string;
  district: string;
  countryCode?: string;
  createdAt: string;
}

export async function isVerifiedHospital(
  name: string,
  district: string,
): Promise<boolean> {
  if (!(await ready())) return memIsVerifiedHospital(name, district);
  const found = await getPrisma().verifiedHospital.findFirst({
    where: {
      name: { equals: name.trim(), mode: "insensitive" },
      district: { equals: district.trim(), mode: "insensitive" },
    },
    select: { id: true },
  });
  return Boolean(found);
}

export async function listVerifiedHospitals(): Promise<VerifiedHospital[]> {
  if (!(await ready())) return memListVerifiedHospitals();
  const rows = await getPrisma().verifiedHospital.findMany({
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    district: r.district,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function addVerifiedHospital(
  name: string,
  district: string,
): Promise<VerifiedHospital> {
  if (!(await ready())) return memAddVerifiedHospital(name, district);
  const { rows } = await getPool().query<{
    id: string;
    name: string;
    district: string;
    country_code?: string | null;
    created_at: Date;
  }>(
    `INSERT INTO verified_hospitals (id, name, district, country_code)
     VALUES (gen_random_uuid(), $1, $2, $3)
     ON CONFLICT (lower(name), lower(district)) DO UPDATE SET name = EXCLUDED.name
     RETURNING id, name, district, country_code, created_at`,
    [name.trim(), district.trim(), getActiveCountryPack().code],
  );
  const r = rows[0];
  return {
    id: r.id,
    name: r.name,
    district: r.district,
    countryCode: r.country_code ?? DEFAULT_COUNTRY_CODE,
    createdAt: r.created_at.toISOString(),
  };
}

export async function removeVerifiedHospital(id: string): Promise<boolean> {
  if (!(await ready())) return memRemoveVerifiedHospital(id);
  const result = await getPrisma().verifiedHospital.deleteMany({
    where: { id },
  });
  return result.count > 0;
}
