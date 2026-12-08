import { getPool, ready } from "../client";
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
  createdAt: string;
}

export async function isVerifiedHospital(
  name: string,
  district: string,
): Promise<boolean> {
  if (!(await ready())) return memIsVerifiedHospital(name, district);
  const { rows } = await getPool().query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM verified_hospitals
        WHERE lower(name) = lower($1) AND lower(district) = lower($2)
     ) AS exists`,
    [name.trim(), district.trim()],
  );
  return Boolean(rows[0]?.exists);
}

export async function listVerifiedHospitals(): Promise<VerifiedHospital[]> {
  if (!(await ready())) return memListVerifiedHospitals();
  const { rows } = await getPool().query<{
    id: string;
    name: string;
    district: string;
    created_at: Date;
  }>(
    `SELECT id, name, district, created_at FROM verified_hospitals ORDER BY created_at DESC`,
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    district: r.district,
    createdAt: r.created_at.toISOString(),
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
    created_at: Date;
  }>(
    `INSERT INTO verified_hospitals (id, name, district)
     VALUES (gen_random_uuid(), $1, $2)
     ON CONFLICT (lower(name), lower(district)) DO UPDATE SET name = EXCLUDED.name
     RETURNING id, name, district, created_at`,
    [name.trim(), district.trim()],
  );
  const r = rows[0];
  return {
    id: r.id,
    name: r.name,
    district: r.district,
    createdAt: r.created_at.toISOString(),
  };
}

export async function removeVerifiedHospital(id: string): Promise<boolean> {
  if (!(await ready())) return memRemoveVerifiedHospital(id);
  const { rowCount } = await getPool().query(
    `DELETE FROM verified_hospitals WHERE id = $1::uuid`,
    [id],
  );
  return (rowCount ?? 0) > 0;
}
