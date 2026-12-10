import { getPool, ready } from "../client";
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
  const id = makeId();
  const { rows } = await getPool().query<{ created_at: Date }>(
    `INSERT INTO donor_offers (id, request_id, donor_name, eta_minutes)
     VALUES ($1::uuid, $2::uuid, $3, $4)
     RETURNING created_at`,
    [id, input.requestId, input.donorName.trim(), input.etaMinutes],
  );
  return { id, createdAt: rows[0].created_at.toISOString() };
}

export async function countDonorOffers(requestId: string): Promise<number> {
  if (!(await ready())) return memCountDonorOffers(requestId);
  const { rows } = await getPool().query<{ count: string }>(
    `SELECT count(*)::text AS count FROM donor_offers WHERE request_id = $1::uuid`,
    [requestId],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function listDonorOffers(
  requestId: string,
): Promise<Array<{ donorName: string; etaMinutes: number; createdAt: string }>> {
  if (!(await ready())) return memListDonorOffers(requestId);
  const { rows } = await getPool().query<{
    donor_name: string;
    eta_minutes: number;
    created_at: Date;
  }>(
    `SELECT donor_name, eta_minutes, created_at
       FROM donor_offers
      WHERE request_id = $1::uuid
      ORDER BY created_at ASC`,
    [requestId],
  );
  return rows.map((row) => ({
    donorName: row.donor_name,
    etaMinutes: row.eta_minutes,
    createdAt: row.created_at.toISOString(),
  }));
}
