import { DEFAULT_COUNTRY_CODE, getActiveCountryPack } from "@/data/countries";
import { makeId } from "@/shared/utils";
import { ready } from "../client";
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
  const prisma = getPrisma();
  const trimmedName = name.trim();
  const trimmedDistrict = district.trim();
  const existing = await prisma.verifiedHospital.findFirst({
    where: {
      name: { equals: trimmedName, mode: "insensitive" },
      district: { equals: trimmedDistrict, mode: "insensitive" },
    },
  });
  if (existing) {
    const updated = await prisma.verifiedHospital.update({
      where: { id: existing.id },
      data: { name: trimmedName },
    });
    return {
      id: updated.id,
      name: updated.name,
      district: updated.district,
      countryCode: updated.countryCode ?? DEFAULT_COUNTRY_CODE,
      createdAt: updated.createdAt.toISOString(),
    };
  }
  const created = await prisma.verifiedHospital.create({
    data: {
      id: makeId(),
      name: trimmedName,
      district: trimmedDistrict,
      countryCode: getActiveCountryPack().code,
    },
  });
  return {
    id: created.id,
    name: created.name,
    district: created.district,
    countryCode: created.countryCode ?? DEFAULT_COUNTRY_CODE,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function removeVerifiedHospital(id: string): Promise<boolean> {
  if (!(await ready())) return memRemoveVerifiedHospital(id);
  const result = await getPrisma().verifiedHospital.deleteMany({
    where: { id },
  });
  return result.count > 0;
}
