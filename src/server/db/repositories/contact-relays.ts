import { createHash } from "node:crypto";
import { getPool, ready } from "../client";
import {
  memCreateContactRelay,
  memGetContactRelayByCode,
  memCloseContactRelaysForRequest,
  memCloseContactRelay,
  memListContactRelaysForRequest,
  memRecordRelayMessage,
  memCountRelayMessages,
  memCloseStaleRelays,
  type ContactRelay as MemContactRelay,
} from "../memory";

export interface ContactRelay {
  id: string;
  code: string;
  requestId: string;
  donorPhone: string;
  donorWaId: string | null;
  requesterWaId: string | null;
  status: "OPEN" | "CLOSED";
  createdAt: string;
}

function fromMem(r: MemContactRelay): ContactRelay {
  return {
    id: r.id,
    code: r.code,
    requestId: r.requestId,
    donorPhone: r.donorPhone,
    donorWaId: r.donorWaId,
    requesterWaId: r.requesterWaId,
    status: r.status,
    createdAt: r.createdAt,
  };
}

export async function createContactRelay(input: {
  requestId: string;
  donorPhone: string;
  donorWaId?: string | null;
  requesterWaId?: string | null;
}): Promise<ContactRelay> {
  if (!(await ready())) {
    return fromMem(memCreateContactRelay(input));
  }
  const pool = getPool();
  // Reuse an open relay for the same request+donor.
  const { rows: existing } = await pool.query<{
    id: string;
    code: string;
    request_id: string;
    donor_phone: string;
    donor_wa_id: string | null;
    requester_wa_id: string | null;
    status: string;
    created_at: Date;
  }>(
    `SELECT id, code, request_id, donor_phone, donor_wa_id, requester_wa_id, status, created_at
       FROM contact_relays
      WHERE request_id = $1::uuid AND donor_phone = $2 AND status = 'OPEN'
      LIMIT 1`,
    [input.requestId, input.donorPhone],
  );
  if (existing[0]) {
    const r = existing[0];
    return {
      id: r.id,
      code: r.code,
      requestId: r.request_id,
      donorPhone: r.donor_phone,
      donorWaId: r.donor_wa_id,
      requesterWaId: r.requester_wa_id,
      status: r.status as "OPEN" | "CLOSED",
      createdAt: r.created_at.toISOString(),
    };
  }
  // Mint a unique code.
  let code = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < 6; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    code = out;
    const { rows: clash } = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM contact_relays WHERE code = $1) AS exists`,
      [code],
    );
    if (!clash[0]?.exists) break;
  }
  const { rows } = await pool.query<{
    id: string;
    code: string;
    request_id: string;
    donor_phone: string;
    donor_wa_id: string | null;
    requester_wa_id: string | null;
    status: string;
    created_at: Date;
  }>(
    `INSERT INTO contact_relays (id, code, request_id, donor_phone, donor_wa_id, requester_wa_id)
     VALUES (gen_random_uuid(), $1, $2::uuid, $3, $4, $5)
     RETURNING id, code, request_id, donor_phone, donor_wa_id, requester_wa_id, status, created_at`,
    [code, input.requestId, input.donorPhone, input.donorWaId ?? null, input.requesterWaId ?? null],
  );
  const r = rows[0];
  return {
    id: r.id,
    code: r.code,
    requestId: r.request_id,
    donorPhone: r.donor_phone,
    donorWaId: r.donor_wa_id,
    requesterWaId: r.requester_wa_id,
    status: r.status as "OPEN" | "CLOSED",
    createdAt: r.created_at.toISOString(),
  };
}

export async function getContactRelayByCode(code: string): Promise<ContactRelay | null> {
  await closeStaleRelays();
  if (!(await ready())) {
    memCloseStaleRelays();
    const r = memGetContactRelayByCode(code);
    return r ? fromMem(r) : null;
  }
  const { rows } = await getPool().query<{
    id: string;
    code: string;
    request_id: string;
    donor_phone: string;
    donor_wa_id: string | null;
    requester_wa_id: string | null;
    status: string;
    created_at: Date;
  }>(
    `SELECT id, code, request_id, donor_phone, donor_wa_id, requester_wa_id, status, created_at
       FROM contact_relays WHERE upper(code) = upper($1) LIMIT 1`,
    [code.trim()],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    code: r.code,
    requestId: r.request_id,
    donorPhone: r.donor_phone,
    donorWaId: r.donor_wa_id,
    requesterWaId: r.requester_wa_id,
    status: r.status as "OPEN" | "CLOSED",
    createdAt: r.created_at.toISOString(),
  };
}

export async function closeContactRelaysForRequest(requestId: string): Promise<void> {
  if (!(await ready())) {
    memCloseContactRelaysForRequest(requestId);
    return;
  }
  await getPool().query(
    `UPDATE contact_relays SET status = 'CLOSED' WHERE request_id = $1::uuid`,
    [requestId],
  );
}

export async function closeContactRelay(relayId: string): Promise<void> {
  if (!(await ready())) {
    memCloseContactRelay(relayId);
    return;
  }
  await getPool().query(
    `UPDATE contact_relays SET status = 'CLOSED' WHERE id = $1::uuid`,
    [relayId],
  );
}

export async function listContactRelaysForRequest(requestId: string): Promise<ContactRelay[]> {
  if (!(await ready())) {
    return memListContactRelaysForRequest(requestId).map(fromMem);
  }
  const { rows } = await getPool().query<{
    id: string;
    code: string;
    request_id: string;
    donor_phone: string;
    donor_wa_id: string | null;
    requester_wa_id: string | null;
    status: string;
    created_at: Date;
  }>(
    `SELECT id, code, request_id, donor_phone, donor_wa_id, requester_wa_id, status, created_at
       FROM contact_relays WHERE request_id = $1::uuid ORDER BY created_at DESC`,
    [requestId],
  );
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    requestId: r.request_id,
    donorPhone: r.donor_phone,
    donorWaId: r.donor_wa_id,
    requesterWaId: r.requester_wa_id,
    status: r.status as "OPEN" | "CLOSED",
    createdAt: r.created_at.toISOString(),
  }));
}
export const RELAY_MESSAGE_CAP = 100;

export async function recordRelayMessage(input: {
  relayId: string;
  senderWaId: string;
  body: string;
}): Promise<{ id: string; count: number }> {
  if (!(await ready())) {
    return memRecordRelayMessage(input);
  }
  const pool = getPool();
  const bodyHash = createHash("sha256").update(input.body).digest("hex");
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO relay_messages (relay_id, sender_wa_id, body_hash, body_length)
     VALUES ($1::uuid, $2, $3, $4)
     RETURNING id`,
    [input.relayId, input.senderWaId, bodyHash, input.body.length],
  );
  const count = await countRelayMessages(input.relayId);
  return { id: rows[0].id, count };
}

export async function countRelayMessages(relayId: string): Promise<number> {
  if (!(await ready())) return memCountRelayMessages(relayId);
  const { rows } = await getPool().query<{ count: string }>(
    `SELECT count(*)::text AS count FROM relay_messages WHERE relay_id = $1::uuid`,
    [relayId],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function closeStaleRelays(now: Date = new Date()): Promise<number> {
  if (!(await ready())) return memCloseStaleRelays(now);
  const { rowCount } = await getPool().query(
    `UPDATE contact_relays
        SET status = 'CLOSED'
      WHERE status = 'OPEN'
        AND created_at < $1::timestamptz - interval '7 days'
        AND NOT EXISTS (
              SELECT 1 FROM relay_messages
               WHERE relay_id = contact_relays.id
                 AND created_at > $1::timestamptz - interval '7 days'
            )`,
    [now.toISOString()],
  );
  return rowCount ?? 0;
}
