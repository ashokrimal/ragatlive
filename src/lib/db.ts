import { Pool, type PoolClient } from "pg";
import { createSeedDatabase } from "@/data/seed";
import type {
  BloodGroup,
  BloodRequest,
  Database,
  Donor,
  MessageLog,
  RequestSource,
  RequestStatus,
  Urgency,
  WhatsAppSession,
} from "./types";
import { makeId, makeShortCode, normalizePhone } from "./utils";
import { canDonateTo } from "./blood-logic";

/**
 * PostgreSQL-backed store. The JSON file store that used to live here lost
 * every write on a serverless cold start (read-only project dir, per-instance
 * filesystem), so posted requests vanished. Postgres is the shared, durable
 * source of truth for the web app and the WhatsApp bot alike.
 *
 * Schema, seed data and behaviour are unchanged:
 *   blood_requests / donors / whatsapp_sessions / message_logs
 *   ACTIVE requests expire 24h after they are posted.
 */

export const REQUEST_TTL_HOURS = 24;

/** Advisory lock so two cold-starting instances never seed at the same time. */
const SEED_LOCK_KEY = 7_412_001;

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS blood_requests (
  id uuid PRIMARY KEY,
  short_code varchar(8) NOT NULL,
  blood_group varchar(3) NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  units_needed integer NOT NULL DEFAULT 1 CHECK (units_needed BETWEEN 1 AND 10),
  urgency varchar(10) NOT NULL DEFAULT 'URGENT' CHECK (urgency IN ('CRITICAL','URGENT','NORMAL')),
  patient_name varchar(100),
  hospital_name varchar(150) NOT NULL,
  city varchar(100) NOT NULL,
  district varchar(100) NOT NULL,
  contact_phone varchar(20) NOT NULL,
  requester_wa_id varchar(30),
  status varchar(12) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','FULFILLED','EXPIRED','CANCELLED')),
  source varchar(10) NOT NULL DEFAULT 'WEB' CHECK (source IN ('WEB','WHATSAPP')),
  is_verified boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  fulfilled_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT true;
CREATE UNIQUE INDEX IF NOT EXISTS blood_requests_short_code_key ON blood_requests (upper(short_code));
CREATE INDEX IF NOT EXISTS blood_requests_status_created_idx ON blood_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS blood_requests_contact_phone_idx ON blood_requests (contact_phone);
CREATE INDEX IF NOT EXISTS blood_requests_requester_wa_id_idx ON blood_requests (requester_wa_id);
CREATE INDEX IF NOT EXISTS blood_requests_district_idx ON blood_requests (district);

CREATE TABLE IF NOT EXISTS donors (
  id uuid PRIMARY KEY,
  name varchar(100) NOT NULL,
  blood_group varchar(3) NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  phone varchar(20) NOT NULL UNIQUE,
  wa_id varchar(30),
  city varchar(100) NOT NULL,
  district varchar(100) NOT NULL,
  is_available boolean NOT NULL DEFAULT true,
  status varchar(10) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','COOLDOWN','PAUSED')),
  last_donated_at timestamptz,
  eligible_again_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE donors ADD COLUMN IF NOT EXISTS eligible_again_at timestamptz;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS status varchar(10) NOT NULL DEFAULT 'ACTIVE';
UPDATE donors SET status = CASE
  WHEN last_donated_at > now() - interval '90 days' THEN 'COOLDOWN'
  WHEN is_available THEN 'ACTIVE'
  ELSE 'PAUSED'
END
WHERE status IS DISTINCT FROM CASE
  WHEN last_donated_at > now() - interval '90 days' THEN 'COOLDOWN'
  WHEN is_available THEN 'ACTIVE'
  ELSE 'PAUSED'
END;
CREATE INDEX IF NOT EXISTS donors_district_group_idx ON donors (district, blood_group);
CREATE INDEX IF NOT EXISTS donors_wa_id_idx ON donors (wa_id);

CREATE TABLE IF NOT EXISTS whatsapp_sessions (
  wa_id varchar(30) PRIMARY KEY,
  current_intent varchar(50) NOT NULL,
  draft_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS message_logs (
  id uuid PRIMARY KEY,
  wa_id varchar(30) NOT NULL,
  direction varchar(3) NOT NULL CHECK (direction IN ('IN','OUT')),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS message_logs_created_idx ON message_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS message_logs_wa_id_idx ON message_logs (wa_id);

CREATE TABLE IF NOT EXISTS donor_responses (
  id uuid PRIMARY KEY,
  request_code varchar(8) NOT NULL,
  donor_wa_id varchar(30) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_code, donor_wa_id)
);
CREATE TABLE IF NOT EXISTS whatsapp_message_statuses (
  wamid varchar(255) PRIMARY KEY,
  status varchar(20) NOT NULL CHECK (status IN ('sent','delivered','read','failed')),
  status_timestamp timestamptz NOT NULL,
  error_code varchar(50),
  error_title varchar(255),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS whatsapp_message_statuses_updated_idx ON whatsapp_message_statuses (updated_at DESC);
CREATE INDEX IF NOT EXISTS donor_responses_request_idx ON donor_responses (request_code);
CREATE TABLE IF NOT EXISTS ragatlive_counters (
  counter_key varchar(50) PRIMARY KEY,
  counter_value bigint NOT NULL DEFAULT 0
);
INSERT INTO ragatlive_counters (counter_key, counter_value) VALUES ('lives_saved', 0) ON CONFLICT (counter_key) DO NOTHING;
`;

type GlobalState = {
  pool?: Pool;
  ready?: Promise<void>;
};

const state: GlobalState = ((
  globalThis as unknown as { __ragatLiveDb?: GlobalState }
).__ragatLiveDb ??= {});

/**
 * Connection string, pooled first. The Prisma Postgres integration on Vercel
 * sets DATABASE_URL (direct TCP, only ~10 connections on the free plan) and
 * DATABASE_URL_POOLED; application traffic must use the pooled endpoint.
 */
function connectionString(): string {
  const candidates = [
    process.env.DATABASE_URL_POOLED,
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.PRISMA_DATABASE_URL,
  ];
  for (const candidate of candidates) {
    const url = candidate?.trim();
    if (!url) continue;
    if (url.startsWith("prisma+postgres://")) {
      throw new Error(
        "The configured database URL uses Prisma Accelerate (prisma+postgres://), which the pg driver cannot use. Use the pooled TCP string instead (DATABASE_URL_POOLED or the Prisma Console pooled connection string).",
      );
    }
    if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
      return url;
    }
  }
  return "";
}

function sslFor(url: string): boolean | { rejectUnauthorized: boolean } | undefined {
  let mode: string | null = null;
  try {
    mode = new URL(url).searchParams.get("sslmode");
  } catch {
    mode = null;
  }
  // Prisma Postgres requires TLS (sslmode=require); local Postgres does not.
  if (mode === "disable") return false;
  if (mode === "verify-full") return { rejectUnauthorized: true };
  if (mode) return { rejectUnauthorized: false };
  if (/@(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\//i.test(url)) return false;
  // Managed Postgres (Prisma, Neon, Supabase, Vercel) presents a CA we do not ship.
  return { rejectUnauthorized: false };
}

function getPool(): Pool {
  if (state.pool) return state.pool;
  const url = connectionString();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add the PostgreSQL connection string (Neon, Supabase, Vercel Postgres or local) to the environment.",
    );
  }
  state.pool = new Pool({
    connectionString: url,
    // Small pools per serverless instance; the pooled endpoint multiplexes them.
    max: Number(process.env.PGPOOL_MAX ?? 3),
    ssl: sslFor(url),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
  });
  state.pool.on("error", (error) => {
    console.error("[ragatlive] idle postgres client error", { name: error.name, code: (error as { code?: string }).code });
  });
  return state.pool;
}

/** Create tables once per process, then seed only an entirely empty database. */
async function initialize(): Promise<void> {
  const pool = getPool();
  await pool.query(SCHEMA_SQL);
  // Remove plaintext phone numbers and message bodies written by older versions.
  await pool.query(
    `UPDATE message_logs SET wa_id = 'redacted', body = '[message content redacted]'
      WHERE wa_id <> 'redacted' OR body <> '[message content redacted]'`,
  );

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [SEED_LOCK_KEY]);
    const { rows } = await client.query<{ requests: string; donors: string }>(
      `SELECT (SELECT count(*) FROM blood_requests)::text AS requests,
              (SELECT count(*) FROM donors)::text AS donors`,
    );
    const empty =
      Number(rows[0]?.requests ?? "0") === 0 && Number(rows[0]?.donors ?? "0") === 0;
    if (empty) await seed(client);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function seed(client: PoolClient): Promise<void> {
  const db = createSeedDatabase();

  for (const request of db.requests) {
    await client.query(
      `INSERT INTO blood_requests (
         id, short_code, blood_group, units_needed, urgency, patient_name,
         hospital_name, city, district, contact_phone, requester_wa_id,
         status, source, notes, created_at, fulfilled_at, expires_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       ON CONFLICT DO NOTHING`,
      [
        request.id,
        request.shortCode,
        request.bloodGroup,
        request.unitsNeeded,
        request.urgency,
        request.patientName,
        request.hospitalName,
        request.city,
        request.district,
        request.contactPhone,
        request.requesterWaId,
        request.status,
        request.source,
        request.notes,
        request.createdAt,
        request.fulfilledAt,
        request.expiresAt,
      ],
    );
  }

  for (const donor of db.donors) {
    await client.query(
      `INSERT INTO donors (
         id, name, blood_group, phone, wa_id, city, district,
         is_available, last_donated_at, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (phone) DO NOTHING`,
      [
        donor.id,
        donor.name,
        donor.bloodGroup,
        donor.phone,
        donor.waId,
        donor.city,
        donor.district,
        donor.isAvailable,
        donor.lastDonatedAt,
        donor.createdAt,
      ],
    );
  }
}

function ready(): Promise<void> {
  state.ready ??= initialize().catch((error) => {
    // Do not cache a failed init: the next request retries against the database.
    state.ready = undefined;
    throw error;
  });
  return state.ready;
}

interface RequestRow {
  id: string;
  short_code: string;
  blood_group: BloodGroup;
  units_needed: number;
  urgency: Urgency;
  patient_name: string | null;
  hospital_name: string;
  city: string;
  district: string;
  contact_phone: string;
  requester_wa_id: string | null;
  status: RequestStatus;
  source: RequestSource;
  is_verified: boolean;
  notes: string | null;
  created_at: Date;
  fulfilled_at: Date | null;
  expires_at: Date;
}

interface DonorRow {
  id: string;
  name: string;
  blood_group: BloodGroup;
  phone: string;
  wa_id: string | null;
  city: string;
  district: string;
  is_available: boolean;
  status: Donor["status"];
  last_donated_at: Date | null;
  eligible_again_at: Date | null;
  created_at: Date;
}

interface SessionRow {
  wa_id: string;
  current_intent: WhatsAppSession["currentIntent"];
  draft_payload: Record<string, unknown>;
  updated_at: Date;
}

interface MessageRow {
  id: string;
  wa_id: string;
  direction: MessageLog["direction"];
  body: string;
  created_at: Date;
}

function iso(value: Date | string): string {
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

function mapRequest(row: RequestRow): BloodRequest {
  return {
    id: row.id,
    shortCode: row.short_code,
    bloodGroup: row.blood_group,
    unitsNeeded: row.units_needed,
    urgency: row.urgency,
    patientName: row.patient_name,
    hospitalName: row.hospital_name,
    city: row.city,
    district: row.district,
    contactPhone: row.contact_phone,
    requesterWaId: row.requester_wa_id,
    status: row.status,
    source: row.source,
    isVerified: row.is_verified,
    notes: row.notes,
    createdAt: iso(row.created_at),
    fulfilledAt: row.fulfilled_at ? iso(row.fulfilled_at) : null,
    expiresAt: iso(row.expires_at),
  };
}

function mapDonor(row: DonorRow): Donor {
  return {
    id: row.id,
    name: row.name,
    bloodGroup: row.blood_group,
    phone: row.phone,
    waId: row.wa_id,
    city: row.city,
    district: row.district,
    isAvailable: row.is_available,
    status: row.status,
    lastDonatedAt: row.last_donated_at ? iso(row.last_donated_at) : null,
    eligibleAgainAt: row.eligible_again_at ? iso(row.eligible_again_at) : null,
    createdAt: iso(row.created_at),
  };
}

/** Expire stale ACTIVE requests (24h TTL) in memory. Kept for callers/tests. */
export function expireStaleRequests(db: Database, now = Date.now()): boolean {
  let changed = false;
  for (const request of db.requests) {
    if (request.status === "ACTIVE" && new Date(request.expiresAt).getTime() <= now) {
      request.status = "EXPIRED";
      changed = true;
    }
  }
  return changed;
}

async function expireDueRequests(): Promise<number> {
  const result = await getPool().query(
    `UPDATE blood_requests
        SET status = 'EXPIRED'
      WHERE status = 'ACTIVE'
        AND expires_at <= now()`,
  );
  return result.rowCount ?? 0;
}

/** Ensure the schema exists and apply the 24h TTL before any read. */
async function touch(): Promise<void> {
  await ready();
  await expireDueRequests();
}

export async function listRequests(): Promise<BloodRequest[]> {
  await touch();
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests WHERE is_verified = true ORDER BY created_at DESC`,
  );
  return rows.map(mapRequest);
}

export async function getRequestByCode(code: string): Promise<BloodRequest | null> {
  await touch();
  const normalized = code.trim().toUpperCase();
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests WHERE upper(short_code) = $1 LIMIT 1`,
    [normalized],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

export async function countRecentActiveRequestsForWaId(waId: string): Promise<number> {
  await touch();
  const { rows } = await getPool().query<{ count: string }>(
    `SELECT count(*)::text AS count FROM blood_requests
      WHERE requester_wa_id = $1 AND status = 'ACTIVE'
        AND created_at >= now() - interval '24 hours'`,
    [waId],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function verifyRequestByWhatsApp(code: string, waId: string): Promise<BloodRequest | null> {
  await touch();
  const phone = normalizePhone(waId);
  if (!phone) return null;
  const { rows } = await getPool().query<RequestRow>(
    `UPDATE blood_requests SET is_verified = true
      WHERE upper(short_code) = $1 AND contact_phone = $2 AND status = 'ACTIVE'
      RETURNING *`,
    [code.trim().toUpperCase(), phone],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

export async function getDonorByWhatsApp(waId: string): Promise<Donor | null> {
  await ready();
  const phone = normalizePhone(waId);
  const { rows } = await getPool().query<DonorRow>(
    `SELECT * FROM donors WHERE wa_id = $1 OR phone = $2 LIMIT 1`,
    [waId, phone ?? waId],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function recordWhatsAppMessageStatus(input: {
  wamid: string;
  status: "sent" | "delivered" | "read" | "failed";
  timestamp?: string | null;
  errorCode?: string | number | null;
  errorTitle?: string | null;
}): Promise<void> {
  if (!input.wamid || input.wamid.length > 255) return;
  await ready();
  const seconds = Number(input.timestamp);
  const statusAt = Number.isFinite(seconds) && seconds > 0
    ? new Date(seconds * 1000)
    : new Date();
  await getPool().query(
    `INSERT INTO whatsapp_message_statuses
       (wamid, status, status_timestamp, error_code, error_title)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (wamid) DO UPDATE SET
       status = EXCLUDED.status,
       status_timestamp = EXCLUDED.status_timestamp,
       error_code = EXCLUDED.error_code,
       error_title = EXCLUDED.error_title,
       updated_at = now()
     WHERE EXCLUDED.status_timestamp >= whatsapp_message_statuses.status_timestamp`,
    [
      input.wamid,
      input.status,
      statusAt.toISOString(),
      input.errorCode == null ? null : String(input.errorCode).slice(0, 50),
      input.errorTitle?.slice(0, 255) ?? null,
    ],
  );
}

export async function registerDonorResponse(code: string, waId: string): Promise<{ accepted: boolean; requesterPhone: string | null; reason?: string }> {
  await touch();
  const donor = await getDonorByWhatsApp(waId);
  if (!donor) return { accepted: false, requesterPhone: null, reason: "REGISTER" };
  if (donor.status !== "ACTIVE" || !donor.isAvailable || (donor.eligibleAgainAt && new Date(donor.eligibleAgainAt).getTime() > Date.now()) || (donor.lastDonatedAt && Date.now() - new Date(donor.lastDonatedAt).getTime() < 90 * 24 * 60 * 60 * 1000)) {
    return { accepted: false, requesterPhone: null, reason: "COOLDOWN" };
  }
  const request = await getRequestByCode(code);
  if (!request || request.status !== "ACTIVE" || !request.isVerified) {
    return { accepted: false, requesterPhone: null, reason: "NOT_FOUND" };
  }
  if (!canDonateTo(donor.bloodGroup, request.bloodGroup)) {
    return { accepted: false, requesterPhone: null, reason: "INCOMPATIBLE" };
  }
  const response = await getPool().query(
    `INSERT INTO donor_responses (id, request_code, donor_wa_id)
      VALUES ($1, $2, $3) ON CONFLICT (request_code, donor_wa_id) DO NOTHING
      RETURNING id`,
    [makeId(), request.shortCode, waId],
  );
  if (response.rowCount !== 1) {
    return { accepted: false, requesterPhone: null, reason: "ALREADY_RESPONDED" };
  }
  return { accepted: true, requesterPhone: request.contactPhone };
}

export async function getActiveRequestForWaId(
  waId: string,
): Promise<BloodRequest | null> {
  await touch();
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests
      WHERE requester_wa_id = $1 AND status = 'ACTIVE'
      ORDER BY created_at DESC
      LIMIT 1`,
    [waId],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

export interface CreateRequestInput {
  bloodGroup: BloodGroup;
  unitsNeeded?: number;
  urgency?: Urgency;
  patientName?: string | null;
  hospitalName: string;
  city: string;
  district: string;
  contactPhone: string;
  requesterWaId?: string | null;
  source?: RequestSource;
  notes?: string | null;
  expiresInHours?: number;
  isVerified?: boolean;
}

export async function createRequest(
  input: CreateRequestInput,
): Promise<BloodRequest> {
  await touch();
  const pool = getPool();
  const taken = await pool.query<{ short_code: string }>(
    `SELECT short_code FROM blood_requests`,
  );
  const codes = new Set(taken.rows.map((row) => row.short_code));
  const now = new Date();
  const unitsNeeded = Math.min(10, Math.max(1, Math.round(input.unitsNeeded ?? 1)));

  for (let attempt = 0; attempt < 5; attempt++) {
    const shortCode = makeShortCode(codes);
    try {
      const { rows } = await pool.query<RequestRow>(
        `INSERT INTO blood_requests (
           id, short_code, blood_group, units_needed, urgency, patient_name,
           hospital_name, city, district, contact_phone, requester_wa_id,
           status, source, is_verified, notes, created_at, fulfilled_at, expires_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'ACTIVE',$12,$13,$14,$15,NULL,$16)
         RETURNING *`,
        [
          makeId(),
          shortCode,
          input.bloodGroup,
          unitsNeeded,
          input.urgency ?? "URGENT",
          input.patientName?.trim() || null,
          input.hospitalName.trim(),
          input.city.trim(),
          input.district.trim(),
          input.contactPhone,
          input.requesterWaId ?? input.contactPhone,
          input.source ?? "WEB",
          input.isVerified ?? (input.source === "WHATSAPP"),
          input.notes?.trim() || null,
          now.toISOString(),
          new Date(now.getTime() + Math.max(1, Math.min(REQUEST_TTL_HOURS, input.expiresInHours ?? REQUEST_TTL_HOURS)) * 3600_000).toISOString(),
        ],
      );
      return mapRequest(rows[0]);
    } catch (error) {
      // 23505 = unique_violation on the short code: draw another one.
      if ((error as { code?: string }).code === "23505") {
        codes.add(shortCode);
        continue;
      }
      throw error;
    }
  }

  throw new Error("Could not allocate a unique short code; please retry.");
}

export async function setRequestStatus(
  code: string,
  status: RequestStatus,
): Promise<BloodRequest | null> {
  await touch();
  const { rows } = await getPool().query<RequestRow>(
    `UPDATE blood_requests
        SET status = $2::text,
            fulfilled_at = CASE WHEN $2::text = 'FULFILLED' THEN now() ELSE NULL END
      WHERE upper(short_code) = $1
      RETURNING *`,
    [code.trim().toUpperCase(), status],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

export async function listDonors(): Promise<Donor[]> {
  await ready();
  const { rows } = await getPool().query<DonorRow>(
    `SELECT * FROM donors ORDER BY created_at DESC`,
  );
  return rows.map(mapDonor);
}

export interface RegisterDonorInput {
  name: string;
  bloodGroup: BloodGroup;
  phone: string;
  city: string;
  district: string;
  waId?: string | null;
  lastDonatedAt?: string | null;
}

export async function registerDonor(
  input: RegisterDonorInput,
): Promise<Donor> {
  await ready();
  const name = input.name.trim();
  const hasLastDonated = input.lastDonatedAt !== undefined;
  const now = new Date().toISOString();

  const { rows } = await getPool().query<DonorRow>(
    `INSERT INTO donors (
       id, name, blood_group, phone, wa_id, city, district,
       is_available, status, last_donated_at, eligible_again_at, created_at
     ) VALUES ($1, COALESCE(NULLIF($2::text, ''), 'Volunteer donor'), $3, $4, $5, $6, $7,
       CASE WHEN $8::timestamptz > now() - interval '90 days' THEN false ELSE true END,
       CASE WHEN $8::timestamptz > now() - interval '90 days' THEN 'COOLDOWN' ELSE 'ACTIVE' END,
       $8, CASE WHEN $8::timestamptz IS NOT NULL THEN $8::timestamptz + interval '90 days' ELSE NULL END, $9)
     ON CONFLICT (phone) DO UPDATE SET
       name = CASE WHEN $2::text <> '' THEN EXCLUDED.name ELSE donors.name END,
       blood_group = EXCLUDED.blood_group,
       city = EXCLUDED.city,
       district = EXCLUDED.district,
       wa_id = COALESCE(EXCLUDED.wa_id, donors.wa_id),
       is_available = CASE
         WHEN COALESCE(EXCLUDED.last_donated_at, donors.last_donated_at) > now() - interval '90 days' THEN false
         ELSE true
       END,
       status = CASE
         WHEN COALESCE(EXCLUDED.last_donated_at, donors.last_donated_at) > now() - interval '90 days' THEN 'COOLDOWN'
         ELSE 'ACTIVE'
       END,
       last_donated_at = CASE WHEN $10 THEN EXCLUDED.last_donated_at ELSE donors.last_donated_at END,
       eligible_again_at = CASE
         WHEN $10 AND EXCLUDED.last_donated_at IS NOT NULL THEN EXCLUDED.last_donated_at + interval '90 days'
         WHEN donors.last_donated_at > now() - interval '90 days' THEN COALESCE(donors.eligible_again_at, donors.last_donated_at + interval '90 days')
         ELSE donors.eligible_again_at
       END
     RETURNING *`,
    [
      makeId(),
      name,
      input.bloodGroup,
      input.phone,
      input.waId ?? input.phone,
      input.city,
      input.district,
      input.lastDonatedAt ?? null,
      now,
      hasLastDonated,
    ],
  );
  return mapDonor(rows[0]);
}

export async function setDonorAvailability(
  phone: string,
  isAvailable: boolean,
): Promise<Donor | null> {
  await ready();
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET is_available = CASE WHEN $2 AND last_donated_at > now() - interval '90 days' THEN false ELSE $2 END,
            status = CASE WHEN last_donated_at > now() - interval '90 days' THEN 'COOLDOWN' WHEN $2 THEN 'ACTIVE' ELSE 'PAUSED' END
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [phone, isAvailable],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function recordDonorDonation(
  waId: string,
): Promise<{ eligibleAgainAt: string; alreadyInCooldown: boolean } | null> {
  await ready();
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ eligible_again_at: Date }>(
      `UPDATE donors
          SET last_donated_at = now(),
              eligible_again_at = now() + interval '90 days',
              is_available = false,
              status = 'COOLDOWN'
        WHERE (wa_id = $1 OR phone = $1)
          AND (last_donated_at IS NULL OR last_donated_at <= now() - interval '90 days')
        RETURNING eligible_again_at`,
      [waId],
    );

    if (!rows[0]) {
      const existing = await client.query<{ eligible_again_at: Date | null; last_donated_at: Date | null }>(
        `SELECT eligible_again_at, last_donated_at FROM donors
          WHERE wa_id = $1 OR phone = $1 LIMIT 1`,
        [waId],
      );
      await client.query("ROLLBACK");
      const donor = existing.rows[0];
      if (!donor) return null;
      const eligible = donor.eligible_again_at ??
        (donor.last_donated_at
          ? new Date(donor.last_donated_at.getTime() + 90 * 24 * 60 * 60 * 1000)
          : null);
      return eligible
        ? { eligibleAgainAt: iso(eligible), alreadyInCooldown: true }
        : null;
    }

    await client.query(
      `INSERT INTO ragatlive_counters (counter_key, counter_value) VALUES ('lives_saved', 1)
       ON CONFLICT (counter_key) DO UPDATE SET counter_value = ragatlive_counters.counter_value + 1`,
    );
    await client.query("COMMIT");
    return { eligibleAgainAt: iso(rows[0].eligible_again_at), alreadyInCooldown: false };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function getSession(
  waId: string,
): Promise<WhatsAppSession | null> {
  await ready();
  const { rows } = await getPool().query<SessionRow>(
    `SELECT * FROM whatsapp_sessions WHERE wa_id = $1 AND updated_at > now() - interval '30 minutes'`,
    [waId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    waId: row.wa_id,
    currentIntent: row.current_intent,
    draftPayload: row.draft_payload ?? {},
    updatedAt: iso(row.updated_at),
  };
}

export async function saveSession(
  waId: string,
  intent: WhatsAppSession["currentIntent"],
  draftPayload: Record<string, unknown>,
): Promise<void> {
  await ready();
  await getPool().query(
    `INSERT INTO whatsapp_sessions (wa_id, current_intent, draft_payload, updated_at)
     VALUES ($1, $2, $3::jsonb, now())
     ON CONFLICT (wa_id) DO UPDATE SET
       current_intent = EXCLUDED.current_intent,
       draft_payload = EXCLUDED.draft_payload,
       updated_at = now()`,
    [waId, intent, JSON.stringify(draftPayload ?? {})],
  );
}

export async function clearSession(waId: string): Promise<void> {
  await ready();
  await getPool().query(`DELETE FROM whatsapp_sessions WHERE wa_id = $1`, [waId]);
}

export async function logMessage(
  _waId: string,
  direction: MessageLog["direction"],
  body: string,
): Promise<void> {
  await ready();
  const pool = getPool();
  // Message logs retain direction and time only; redact both sender number and body.
  await pool.query<MessageRow>(
    `INSERT INTO message_logs (id, wa_id, direction, body, created_at)
     VALUES ($1, $2, $3, $4, now())`,
    [makeId(), "redacted", direction, "[message content redacted]"],
  );
  // Keep the log small, as the file store did (last 500 messages).
  await pool.query(
    `DELETE FROM message_logs
      WHERE id IN (
        SELECT id FROM message_logs ORDER BY created_at DESC, id DESC OFFSET 500
      )`,
  );
}

export async function expireStale(): Promise<number> {
  await ready();
  return expireDueRequests();
}

export async function getStats() {
  await touch();
  const { rows } = await getPool().query<{
    active_requests: string;
    critical_requests: string;
    fulfilled_total: string;
    donors: string;
    available_donors: string;
    districts_covered: string;
    lives_saved: string;
  }>(
    `SELECT
       count(*) FILTER (WHERE status = 'ACTIVE')::text AS active_requests,
       count(*) FILTER (WHERE status = 'ACTIVE' AND urgency = 'CRITICAL')::text AS critical_requests,
       count(*) FILTER (WHERE status = 'FULFILLED')::text AS fulfilled_total,
       (SELECT count(*) FROM donors)::text AS donors,
       (SELECT count(*) FROM donors WHERE is_available)::text AS available_donors,
       (SELECT count(DISTINCT district) FROM blood_requests WHERE is_verified = true)::text AS districts_covered,
       (SELECT counter_value FROM ragatlive_counters WHERE counter_key = 'lives_saved')::text AS lives_saved
     FROM blood_requests WHERE is_verified = true`,
  );
  const row = rows[0];
  return {
    activeRequests: Number(row?.active_requests ?? 0),
    criticalRequests: Number(row?.critical_requests ?? 0),
    donors: Number(row?.donors ?? 0),
    availableDonors: Number(row?.available_donors ?? 0),
    districtsCovered: Number(row?.districts_covered ?? 0),
    fulfilledTotal: Number(row?.fulfilled_total ?? 0),
    livesSaved: Number(row?.lives_saved ?? 0),
  };
}
