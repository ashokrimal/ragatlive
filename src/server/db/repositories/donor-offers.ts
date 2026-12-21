import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId } from "@/shared/utils";
import {
  memCreateDonorOffer,
  memCountDonorOffers,
  memListDonorOffers,
} from "../memory";

export async function createDonorOffer(input: {
  requestId: string;
  donorName: string;
  etaMinutes: number;
}): Promise<{ id: string; createdAt: string }> {
  if (!(await ready())) {
    return memCreateDonorOffer(input);
  }
  const created = await getPrisma().donorOffer.create({
    data: {
      id: makeId(),
      requestId: input.requestId,
      donorName: input.donorName.trim(),
      etaMinutes: input.etaMinutes,
    },
  });
  return { id: created.id, createdAt: created.createdAt.toISOString() };
}

export async function countDonorOffers(requestId: string): Promise<number> {
  if (!(await ready())) return memCountDonorOffers(requestId);
  return getPrisma().donorOffer.count({ where: { requestId } });
}

export async function listDonorOffers(
  requestId: string,
): Promise<Array<{ donorName: string; etaMinutes: number; createdAt: string }>> {
  if (!(await ready())) return memListDonorOffers(requestId);
  const rows = await getPrisma().donorOffer.findMany({
    where: { requestId },
    orderBy: { createdAt: "asc" },
    select: { donorName: true, etaMinutes: true, createdAt: true },
  });
  return rows.map((row) => ({
    donorName: row.donorName,
    etaMinutes: row.etaMinutes,
    createdAt: row.createdAt.toISOString(),
  }));
}
