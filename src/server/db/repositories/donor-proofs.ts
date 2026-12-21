import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId } from "@/shared/utils";
import {
  memDeleteDonorProof,
  memDonorHasProof,
  memGetDonorProof,
  memListDonorProofs,
  memMarkDonorProofViewed,
  memUpsertDonorProof,
} from "../memory";

export interface DonorProofMeta {
  id: string;
  donorId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  viewedAt: string | null;
}

export async function upsertDonorProof(input: {
  donorId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  data: Buffer;
}): Promise<void> {
  if (!(await ready())) {
    memUpsertDonorProof(input);
    return;
  }
  const id = makeId();
  const data = Uint8Array.from(input.data);
  await getPrisma().donorProof.upsert({
    where: { donorId: input.donorId },
    create: {
      id,
      donorId: input.donorId,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      data,
    },
    update: {
      id,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      data,
      uploadedAt: new Date(),
      viewedAt: null,
    },
  });
}

export async function getDonorProof(donorId: string) {
  if (!(await ready())) {
    return memGetDonorProof(donorId);
  }
  const row = await getPrisma().donorProof.findUnique({
    where: { donorId },
  });
  if (!row) return null;
  return {
    id: row.id,
    donorId: row.donorId,
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    data: Buffer.from(row.data),
    uploadedAt: row.uploadedAt.toISOString(),
    viewedAt: row.viewedAt ? row.viewedAt.toISOString() : null,
  };
}

export async function deleteDonorProof(donorId: string): Promise<boolean> {
  if (!(await ready())) return memDeleteDonorProof(donorId);
  const result = await getPrisma().donorProof.deleteMany({
    where: { donorId },
  });
  return result.count > 0;
}

export async function donorHasProof(donorId: string): Promise<boolean> {
  if (!(await ready())) return memDonorHasProof(donorId);
  const found = await getPrisma().donorProof.findUnique({
    where: { donorId },
    select: { id: true },
  });
  return Boolean(found);
}

export async function listDonorProofs(): Promise<DonorProofMeta[]> {
  if (!(await ready())) {
    return memListDonorProofs().map((p) => ({
      id: p.id,
      donorId: p.donorId,
      fileName: p.fileName,
      mimeType: p.mimeType,
      sizeBytes: p.sizeBytes,
      uploadedAt: p.uploadedAt,
      viewedAt: p.viewedAt,
    }));
  }
  const rows = await getPrisma().donorProof.findMany({
    orderBy: { uploadedAt: "desc" },
    select: {
      id: true,
      donorId: true,
      fileName: true,
      mimeType: true,
      sizeBytes: true,
      uploadedAt: true,
      viewedAt: true,
    },
  });
  return rows.map((row) => ({
    id: row.id,
    donorId: row.donorId,
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    uploadedAt: row.uploadedAt.toISOString(),
    viewedAt: row.viewedAt ? row.viewedAt.toISOString() : null,
  }));
}

export async function markDonorProofViewed(donorId: string): Promise<void> {
  if (!(await ready())) {
    memMarkDonorProofViewed(donorId);
    return;
  }
  await getPrisma().donorProof.updateMany({
    where: { donorId },
    data: { viewedAt: new Date() },
  });
}
