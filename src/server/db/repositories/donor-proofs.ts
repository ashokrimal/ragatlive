import { getPool, ready } from "../client";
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
  await getPool().query(
    `INSERT INTO donor_proofs (id, donor_id, file_name, mime_type, size_bytes, data)
     VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6)
     ON CONFLICT (donor_id) DO UPDATE SET
       id = EXCLUDED.id,
       file_name = EXCLUDED.file_name,
       mime_type = EXCLUDED.mime_type,
       size_bytes = EXCLUDED.size_bytes,
       data = EXCLUDED.data,
       uploaded_at = now(),
       viewed_at = NULL`,
    [makeId(), input.donorId, input.fileName, input.mimeType, input.sizeBytes, input.data],
  );
}

export async function getDonorProof(donorId: string) {
  if (!(await ready())) {
    return memGetDonorProof(donorId);
  }
  const { rows } = await getPool().query<{
    id: string;
    donor_id: string;
    file_name: string;
    mime_type: string;
    size_bytes: number;
    data: Buffer;
    uploaded_at: Date;
    viewed_at: Date | null;
  }>(`SELECT * FROM donor_proofs WHERE donor_id = $1::uuid`, [donorId]);
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    donorId: row.donor_id,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    data: row.data,
    uploadedAt: row.uploaded_at.toISOString(),
    viewedAt: row.viewed_at ? row.viewed_at.toISOString() : null,
  };
}

export async function deleteDonorProof(donorId: string): Promise<boolean> {
  if (!(await ready())) return memDeleteDonorProof(donorId);
  const { rowCount } = await getPool().query(
    `DELETE FROM donor_proofs WHERE donor_id = $1::uuid`,
    [donorId],
  );
  return (rowCount ?? 0) > 0;
}

export async function donorHasProof(donorId: string): Promise<boolean> {
  if (!(await ready())) return memDonorHasProof(donorId);
  const { rows } = await getPool().query<{ ok: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM donor_proofs WHERE donor_id = $1::uuid) AS ok`,
    [donorId],
  );
  return Boolean(rows[0]?.ok);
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
  const { rows } = await getPool().query<{
    id: string;
    donor_id: string;
    file_name: string;
    mime_type: string;
    size_bytes: number;
    uploaded_at: Date;
    viewed_at: Date | null;
  }>(
    `SELECT id, donor_id, file_name, mime_type, size_bytes, uploaded_at, viewed_at
       FROM donor_proofs ORDER BY uploaded_at DESC`,
  );
  return rows.map((row) => ({
    id: row.id,
    donorId: row.donor_id,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    uploadedAt: row.uploaded_at.toISOString(),
    viewedAt: row.viewed_at ? row.viewed_at.toISOString() : null,
  }));
}

export async function markDonorProofViewed(donorId: string): Promise<void> {
  if (!(await ready())) {
    memMarkDonorProofViewed(donorId);
    return;
  }
  await getPool().query(
    `UPDATE donor_proofs SET viewed_at = now() WHERE donor_id = $1::uuid`,
    [donorId],
  );
}