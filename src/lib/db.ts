import { Pool } from "pg";
import { COMPATIBLE_DONORS as COMPATIBLE_GROUPS } from "./blood-logic";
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
import {
  DEFAULT_FILTERS,
  MAX_PAGE_SIZE,
  resolveRequestStatus,
} from "./request-filters";
import type { RequestFilters } from "./request-filters";
import { makeId, makeShortCode } from "./utils";
import {
  DUPLICATE_REQUEST_WINDOW_MS,
  normalizeText,
  type DuplicateCandidate,
} from "./anti-abuse";
import {
  memCancelForAbuse,
  memClaimDonorAlerts,
  memClaimDonorEmailAlerts,
  memClaimWhatsAppMessage,
  memClearSession,
  memCountAbuseReports,
  memCountActiveRequestsForPhone,
  memCountDonorResponses,
  memCreateRequest,
  memExpireStale,
  memFindRecentDuplicateRequest,
  memGetActiveRequestForWaId,
  memGetAlertDeliverySummary,
  memGetDonorAlertByMessageId,
  memGetDonorByPhone,
  memGetEmailAlertDeliverySummary,
  memGetFulfilledTrend,
  memGetLatestActiveAlertForDonor,
  memGetRequestByCode,
  memGetRequestById,
  memGetSession,
  memGetStats,
  memListAbuseReports,
  memListAlertCandidates,
  memListDonorResponses,
  memListDonors,
  memListEmailAlertCandidates,
  memListFailedDonorAlerts,
  memListRequests,
  memListRetryableDonorAlerts,
  memLogMessage,
  memMarkDonorAlert,
  memMarkDonorDonated,
  memMarkDonorEmailAlert,
  memOptOutDonorEmail,
  memRecordAbuseReport,
  memRecordDonorResponse,
  memRecordWhatsAppDelivery,
  memRegisterDonor,
  memSaveSession,
  memSetDonorAvailability,
  memSetRequestStatus,
  memUpdateDonorAlertPreferences,
} from "./db-memory";

/**
 * PostgreSQL-backed store. The JSON file store that used to live here lost
 * every write on a serverless cold start (read-only project dir, per-instance
 * filesystem), so posted requests vanished. Postgres is the shared, durable
 * source of truth for the web app and the WhatsApp bot alike.
 *
 * Schema:
 *   blood_requests / donors / whatsapp_sessions / message_logs
 *   donor_alerts / abuse_reports / webhook_deliveries
 *   ACTIVE requests expire 24h after they are posted.
 */

export const REQUEST_TTL_HOURS = 24;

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
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  fulfilled_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);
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
  last_donated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE donors ADD COLUMN IF NOT EXISTS email varchar(254);
ALTER TABLE donors ADD COLUMN IF NOT EXISTS email_opt_in boolean NOT NULL DEFAULT false;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS whatsapp_opt_in boolean NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS donors_district_group_idx ON donors (district, blood_group);
CREATE INDEX IF NOT EXISTS donors_wa_id_idx ON donors (wa_id);
CREATE INDEX IF NOT EXISTS donors_email_opt_in_idx ON donors (district, blood_group) WHERE email_opt_in = true AND email IS NOT NULL;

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

CREATE TABLE IF NOT EXISTS donor_alerts (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL,
  phone varchar(20) NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'SENT' CHECK (status IN ('SENT','FAILED')),
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, phone)
);
CREATE INDEX IF NOT EXISTS donor_alerts_request_idx ON donor_alerts (request_id);

-- Added after the table shipped: Meta's message id links a status callback back
-- to the alert, and the delivery columns record what Meta reported. ALTER ...
-- IF NOT EXISTS keeps existing databases in step; CREATE TABLE only runs once.
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS message_id varchar(120);
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS delivery_status varchar(12);
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS delivery_error varchar(160);
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS delivery_updated_at timestamptz;
-- Donor response tracking: a donor who received an alert can reply "I can donate"
-- and that offer is recorded here, then surfaced to the requester.
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS donor_response varchar(12);
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS responded_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS donor_alerts_message_id_key
  ON donor_alerts (message_id) WHERE message_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS donor_email_alerts (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL,
  phone varchar(20) NOT NULL,
  email varchar(254) NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'SENT' CHECK (status IN ('SENT','FAILED')),
  message_id varchar(160),
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, email)
);
CREATE INDEX IF NOT EXISTS donor_email_alerts_request_idx ON donor_email_alerts (request_id);

CREATE TABLE IF NOT EXISTS abuse_reports (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL,
  short_code varchar(8) NOT NULL,
  reason varchar(20) NOT NULL,
  details text,
  reporter_phone varchar(20),
  reporter_key varchar(80) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS abuse_reports_code_idx ON abuse_reports (upper(short_code));
-- One report per person per request, so a single reporter cannot take a request down.
CREATE UNIQUE INDEX IF NOT EXISTS abuse_reports_reporter_key ON abuse_reports (upper(short_code), reporter_key);

-- One row per inbound WhatsApp message id, so a Meta retry is a no-op.
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  message_id varchar(120) PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS webhook_deliveries_received_idx ON webhook_deliveries (received_at);
`;

type GlobalState = {
  pool?: Pool;
  ready?: Promise<boolean>;
  memoryWarned?: boolean;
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
      return "";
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
    console.error("[ragatlive] idle postgres client error", error);
  });
  return state.pool;
}

function warnMemoryFallback(reason?: string): void {
  if (state.memoryWarned) return;
  state.memoryWarned = true;
  console.warn(
    `[ragatlive] PostgreSQL not connected${reason ? ` (${reason})` : ""} — using in-memory store`,
  );
}

/** Create the tables once per process. Returns false when falling back to memory. */
async function initialize(): Promise<boolean> {
  if (!connectionString()) {
    warnMemoryFallback("DATABASE_URL not set");
    return false;
  }
  try {
    await getPool().query(SCHEMA_SQL);
    return true;
  } catch (error) {
    warnMemoryFallback((error as Error).message);
    return false;
  }
}

function ready(): Promise<boolean> {
  state.ready ??= initialize();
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
  notes: string | null;
  created_at: Date;
  fulfilled_at: Date | null;
  expires_at: Date;
  /** Present on list queries: the filtered row count from `count(*) OVER ()`. */
  total_count?: string;
}

interface DonorRow {
  id: string;
  name: string;
  blood_group: BloodGroup;
  phone: string;
  wa_id: string | null;
  email: string | null;
  email_opt_in: boolean;
  whatsapp_opt_in: boolean;
  city: string;
  district: string;
  is_available: boolean;
  last_donated_at: Date | null;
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
    status: resolveRequestStatus(row.status, row.expires_at),
    source: row.source,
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
    email: row.email ?? null,
    emailOptIn: Boolean(row.email_opt_in),
    whatsappOptIn: row.whatsapp_opt_in ?? true,
    city: row.city,
    district: row.district,
    isAvailable: row.is_available,
    lastDonatedAt: row.last_donated_at ? iso(row.last_donated_at) : null,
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

async function expireDueRequests(): Promise<ExpiredRequestInfo[]> {
  const { rows } = await getPool().query<{
    short_code: string;
    requester_wa_id: string | null;
    contact_phone: string;
  }>(
    `UPDATE blood_requests
        SET status = 'EXPIRED'
      WHERE status = 'ACTIVE'
        AND expires_at <= now()
      RETURNING short_code, requester_wa_id, contact_phone`,
  );
  return rows.map((row) => ({
    shortCode: row.short_code,
    requesterWaId: row.requester_wa_id,
    contactPhone: row.contact_phone,
  }));
}

/**
 * SQL predicate for each status view. ACTIVE rows are matched against their
 * TTL, so an expired request stops being active the moment its 24 hours are up
 * even if the cron sweep has not stamped it yet — no write on the read path.
 */
function statusPredicate(status: RequestFilters["status"]): string {
  switch (status) {
    case "all":
      return "TRUE";
    case "active":
    case "ACTIVE":
      return "(status = 'ACTIVE' AND expires_at > now())";
    case "closed":
      return "(status <> 'ACTIVE' OR expires_at <= now())";
    case "EXPIRED":
      return "(status = 'EXPIRED' OR (status = 'ACTIVE' AND expires_at <= now()))";
    default:
      // FULFILLED or CANCELLED: a whitelisted literal, never caller text.
      return `status = '${status}'`;
  }
}

export interface RequestPage {
  requests: BloodRequest[];
  /** Rows matching the same filters, for the "x of y" count and paging. */
  total: number;
}

/**
 * One page of the board, filtered and paged in SQL. `count(*) OVER ()` returns
 * the filtered total in the same round trip, so the client can say "x of y"
 * and ask for the next page without a second query.
 */
export async function listRequests(
  filters: RequestFilters = DEFAULT_FILTERS,
): Promise<RequestPage> {
  if (!(await ready())) return memListRequests(filters);

  const conditions = [statusPredicate(filters.status)];
  const values: unknown[] = [];

  if (filters.district) {
    values.push(filters.district);
    conditions.push(`district = $${values.length}`);
  }
  if (filters.bloodGroup) {
    values.push(filters.bloodGroup);
    conditions.push(`blood_group = $${values.length}`);
  }
  if (filters.urgency) {
    values.push(filters.urgency);
    conditions.push(`urgency = $${values.length}`);
  }

  // Clamp again here: this is where the SQL LIMIT is decided, whatever the
  // caller passed (the query-string parser already normalises the URL).
  values.push(Math.min(MAX_PAGE_SIZE, Math.max(1, filters.limit)));
  const limitParam = `$${values.length}`;
  values.push(Math.max(0, filters.offset));
  const offsetParam = `$${values.length}`;

  const { rows } = await getPool().query<RequestRow>(
    `SELECT blood_requests.*, count(*) OVER () AS total_count
       FROM blood_requests
      WHERE ${conditions.join(" AND ")}
      ORDER BY (status = 'ACTIVE' AND expires_at > now()) DESC,
               CASE urgency
                 WHEN 'CRITICAL' THEN 0
                 WHEN 'URGENT' THEN 1
                 ELSE 2
               END,
               created_at DESC
      LIMIT ${limitParam} OFFSET ${offsetParam}`,
    values,
  );

  return {
    requests: rows.map(mapRequest),
    total: Number(rows[0]?.total_count ?? 0),
  };
}

export async function getRequestByCode(code: string): Promise<BloodRequest | null> {
  if (!(await ready())) return memGetRequestByCode(code);
  const normalized = code.trim().toUpperCase();
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests WHERE upper(short_code) = $1 LIMIT 1`,
    [normalized],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

export async function getActiveRequestForWaId(
  waId: string,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memGetActiveRequestForWaId(waId);
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests
      WHERE requester_wa_id = $1
        AND status = 'ACTIVE'
        AND expires_at > now()
      ORDER BY created_at DESC
      LIMIT 1`,
    [waId],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

/**
 * Live requests already posted from this number. Counted in SQL so the anti-spam
 * guard on POST no longer loads the whole table.
 */
export async function countActiveRequestsForPhone(phone: string): Promise<number> {
  if (!(await ready())) return memCountActiveRequestsForPhone(phone);
  const { rows } = await getPool().query<{ count: string }>(
    `SELECT count(*)::text AS count
       FROM blood_requests
      WHERE status = 'ACTIVE'
        AND expires_at > now()
        AND (contact_phone = $1 OR requester_wa_id = $1)`,
    [phone],
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * The live request a new post would duplicate, if any. Same district, or the
 * same hospital typed a little differently, and the same blood group — so a
 * hospital asking for two groups is not blocked.
 */
export async function findRecentDuplicateRequest(
  candidate: DuplicateCandidate,
  windowMs: number = DUPLICATE_REQUEST_WINDOW_MS,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memFindRecentDuplicateRequest(candidate, windowMs);
  const hospitalKey = normalizeText(candidate.hospitalName);
  const { rows } = await getPool().query<RequestRow>(
    `SELECT *
       FROM (
         SELECT *,
                btrim(regexp_replace(lower(hospital_name), '[^a-z0-9]+', ' ', 'g')) AS hospital_key
           FROM blood_requests
          WHERE status = 'ACTIVE'
            AND expires_at > now()
            AND created_at > now() - ($4::int * interval '1 millisecond')
            AND blood_group = $2
            AND (contact_phone = $1 OR requester_wa_id = $1)
       ) candidates
      WHERE lower(district) = lower($3)
         OR (
           length($5) >= 5
           AND length(hospital_key) >= 5
           AND (hospital_key LIKE '%' || $5 || '%' OR $5 LIKE '%' || hospital_key || '%')
         )
      ORDER BY created_at DESC
      LIMIT 1`,
    [
      candidate.phone,
      candidate.bloodGroup,
      candidate.district.trim(),
      Math.max(1, Math.round(windowMs)),
      hospitalKey,
    ],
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
}

export async function createRequest(
  input: CreateRequestInput,
): Promise<BloodRequest> {
  if (!(await ready())) return memCreateRequest(input);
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
           status, source, notes, created_at, fulfilled_at, expires_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'ACTIVE',$12,$13,$14,NULL,$15)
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
          input.notes?.trim() || null,
          now.toISOString(),
          new Date(now.getTime() + REQUEST_TTL_HOURS * 3600_000).toISOString(),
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
  if (!(await ready())) return memSetRequestStatus(code, status);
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
  if (!(await ready())) return memListDonors();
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
  email?: string | null;
  emailOptIn?: boolean;
  whatsappOptIn?: boolean;
  lastDonatedAt?: string | null;
}

export async function registerDonor(
  input: RegisterDonorInput,
): Promise<Donor> {
  if (!(await ready())) return memRegisterDonor(input);
  const name = input.name.trim();
  const hasLastDonated = input.lastDonatedAt !== undefined;
  const hasEmail = input.email !== undefined;
  const hasEmailOptIn = input.emailOptIn !== undefined;
  const hasWhatsappOptIn = input.whatsappOptIn !== undefined;
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;
  const emailOptIn = Boolean(input.emailOptIn && normalizedEmail);
  const whatsappOptIn = input.whatsappOptIn ?? true;
  const now = new Date().toISOString();

  const { rows } = await getPool().query<DonorRow>(
    `INSERT INTO donors (
       id, name, blood_group, phone, wa_id, email, email_opt_in, whatsapp_opt_in,
       city, district, is_available, last_donated_at, created_at
     ) VALUES ($1, COALESCE(NULLIF($2::text, ''), 'Volunteer donor'), $3, $4, $5, $6, $7, $8, $9, $10, true, $11, $12)
     ON CONFLICT (phone) DO UPDATE SET
       name = CASE WHEN $2::text <> '' THEN EXCLUDED.name ELSE donors.name END,
       blood_group = EXCLUDED.blood_group,
       city = EXCLUDED.city,
       district = EXCLUDED.district,
       wa_id = COALESCE(EXCLUDED.wa_id, donors.wa_id),
       email = CASE WHEN $13 THEN EXCLUDED.email ELSE donors.email END,
       email_opt_in = CASE WHEN $14 THEN EXCLUDED.email_opt_in ELSE donors.email_opt_in END,
       whatsapp_opt_in = CASE WHEN $15 THEN EXCLUDED.whatsapp_opt_in ELSE donors.whatsapp_opt_in END,
       is_available = true,
       last_donated_at = CASE WHEN $16 THEN EXCLUDED.last_donated_at ELSE donors.last_donated_at END
     RETURNING *`,
    [
      makeId(),
      name,
      input.bloodGroup,
      input.phone,
      input.waId ?? input.phone,
      normalizedEmail,
      emailOptIn,
      whatsappOptIn,
      input.city,
      input.district,
      input.lastDonatedAt ?? null,
      now,
      hasEmail,
      hasEmailOptIn,
      hasWhatsappOptIn,
      hasLastDonated,
    ],
  );
  return mapDonor(rows[0]);
}

export async function getDonorByPhone(phone: string): Promise<Donor | null> {
  if (!(await ready())) return memGetDonorByPhone(phone);
  const { rows } = await getPool().query<DonorRow>(
    `SELECT * FROM donors WHERE phone = $1 OR wa_id = $1 LIMIT 1`,
    [phone],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function setDonorAvailability(
  phone: string,
  isAvailable: boolean,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorAvailability(phone, isAvailable);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET is_available = $2
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [phone, isAvailable],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export interface UpdateDonorAlertPreferencesInput {
  isAvailable?: boolean;
  email?: string | null;
  emailOptIn?: boolean;
  whatsappOptIn?: boolean;
}

export async function updateDonorAlertPreferences(
  phone: string,
  prefs: UpdateDonorAlertPreferencesInput,
): Promise<Donor | null> {
  if (!(await ready())) return memUpdateDonorAlertPreferences(phone, prefs);
  const hasAvailable = prefs.isAvailable !== undefined;
  const hasEmail = prefs.email !== undefined;
  const hasEmailOptIn = prefs.emailOptIn !== undefined;
  const hasWhatsappOptIn = prefs.whatsappOptIn !== undefined;
  const normalizedEmail = prefs.email ? prefs.email.trim().toLowerCase() : null;

  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET is_available = CASE WHEN $2 THEN $3::boolean ELSE is_available END,
            email = CASE WHEN $4 THEN $5::varchar ELSE email END,
            email_opt_in = CASE WHEN $6 THEN $7::boolean ELSE email_opt_in END,
            whatsapp_opt_in = CASE WHEN $8 THEN $9::boolean ELSE whatsapp_opt_in END
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [
      phone,
      hasAvailable,
      Boolean(prefs.isAvailable),
      hasEmail,
      normalizedEmail,
      hasEmailOptIn,
      Boolean(prefs.emailOptIn),
      hasWhatsappOptIn,
      Boolean(prefs.whatsappOptIn),
    ],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function optOutDonorEmail(
  phone: string,
  email: string,
): Promise<Donor | null> {
  if (!(await ready())) return memOptOutDonorEmail(phone, email);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET email_opt_in = false
      WHERE (phone = $1 OR wa_id = $1)
        AND lower(email) = lower($2)
      RETURNING *`,
    [phone, email.trim().toLowerCase()],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

/**
 * Record that a donor has just donated: move them onto the 90-day cooldown
 * without deleting their registration, so they re-enter matching automatically
 * once eligible again.
 */
export async function markDonorDonated(
  phone: string,
): Promise<Donor | null> {
  if (!(await ready())) return memMarkDonorDonated(phone);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET last_donated_at = now(),
            is_available = true
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [phone],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function getSession(
  waId: string,
): Promise<WhatsAppSession | null> {
  if (!(await ready())) return memGetSession(waId);
  const { rows } = await getPool().query<SessionRow>(
    `SELECT * FROM whatsapp_sessions WHERE wa_id = $1`,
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
  if (!(await ready())) {
    memSaveSession(waId, intent, draftPayload);
    return;
  }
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
  if (!(await ready())) {
    memClearSession(waId);
    return;
  }
  await getPool().query(`DELETE FROM whatsapp_sessions WHERE wa_id = $1`, [waId]);
}

export async function logMessage(
  waId: string,
  direction: MessageLog["direction"],
  body: string,
): Promise<void> {
  if (!(await ready())) {
    memLogMessage(waId, direction, body);
    return;
  }
  const pool = getPool();
  await pool.query<MessageRow>(
    `INSERT INTO message_logs (id, wa_id, direction, body, created_at)
     VALUES ($1, $2, $3, $4, now())`,
    [makeId(), waId, direction, body],
  );
  // Keep the log small, as the file store did (last 500 messages).
  await pool.query(
    `DELETE FROM message_logs
      WHERE id IN (
        SELECT id FROM message_logs ORDER BY created_at DESC, id DESC OFFSET 500
      )`,
  );
}

/**
 * Claim one inbound WhatsApp message id before handling it. Meta retries until
 * it is acknowledged and every retry carries the same id, so the primary key is
 * what stops a retry from posting a request — or sending a reply — twice. Ids
 * older than a week are pruned in the same round trip; Meta gives up sooner.
 */
export async function claimWhatsAppMessage(messageId: string): Promise<boolean> {
  if (!(await ready())) return memClaimWhatsAppMessage(messageId);
  const { rows } = await getPool().query<{ claimed: boolean }>(
    `WITH claimed AS (
       INSERT INTO webhook_deliveries (message_id) VALUES ($1)
       ON CONFLICT (message_id) DO NOTHING
       RETURNING 1
     ), pruned AS (
       DELETE FROM webhook_deliveries
        WHERE received_at < now() - interval '7 days'
     )
     SELECT EXISTS (SELECT 1 FROM claimed) AS claimed`,
    [messageId.slice(0, 120)],
  );
  return rows[0]?.claimed ?? false;
}

export interface ExpiredRequestInfo {
  shortCode: string;
  requesterWaId: string | null;
  contactPhone: string;
}

export async function expireStale(): Promise<ExpiredRequestInfo[]> {
  if (!(await ready())) return memExpireStale();
  return expireDueRequests();
}

/** Health-check probe: one round trip that also creates the schema if needed. */
export async function pingDatabase(): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const startedAt = Date.now();
  try {
    const pgReady = await ready();
    if (!pgReady) {
      return { ok: true, latencyMs: Date.now() - startedAt };
    }
    await getPool().query("SELECT 1");
    return { ok: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: (error as Error).message,
    };
  }
}

// --- Donor alerts ----------------------------------------------------------

export interface AlertCandidate {
  phone: string;
  waId: string | null;
  bloodGroup: BloodGroup;
  district: string;
}

/**
 * Donors who can actually help with this request: same district, compatible
 * group, opted in, and past the 90-day cooldown. The requester's own number is
 * never alerted. Ordered so people who have not donated in a long time (or
 * never) go first, then the limit keeps a single request from becoming a
 * broadcast to the whole network.
 */
export async function listAlertCandidates(
  request: BloodRequest,
  limit: number,
): Promise<AlertCandidate[]> {
  if (!(await ready())) return memListAlertCandidates(request, limit);
  const groups = COMPATIBLE_GROUPS[request.bloodGroup] ?? [];
  if (groups.length === 0 || limit <= 0) return [];

  const { rows } = await getPool().query<{
    phone: string;
    wa_id: string | null;
    blood_group: BloodGroup;
    district: string;
  }>(
    `SELECT phone, wa_id, blood_group, district
       FROM donors
      WHERE district = $1
        AND is_available
        AND whatsapp_opt_in
        AND blood_group = ANY($2::text[])
        AND phone <> $3
        AND (last_donated_at IS NULL OR last_donated_at <= now() - interval '90 days')
      ORDER BY last_donated_at NULLS FIRST, created_at ASC
      LIMIT $4`,
    [request.district, groups, request.contactPhone, limit],
  );
  return rows.map((row) => ({
    phone: row.phone,
    waId: row.wa_id,
    bloodGroup: row.blood_group,
    district: row.district,
  }));
}

export interface EmailAlertCandidate {
  phone: string;
  email: string;
  bloodGroup: BloodGroup;
  district: string;
}

export async function listEmailAlertCandidates(
  request: BloodRequest,
  limit: number,
): Promise<EmailAlertCandidate[]> {
  if (!(await ready())) return memListEmailAlertCandidates(request, limit);
  const groups = COMPATIBLE_GROUPS[request.bloodGroup] ?? [];
  if (groups.length === 0 || limit <= 0) return [];

  const { rows } = await getPool().query<{
    phone: string;
    email: string;
    blood_group: BloodGroup;
    district: string;
  }>(
    `SELECT phone, email, blood_group, district
       FROM donors
      WHERE district = $1
        AND is_available
        AND email_opt_in
        AND email IS NOT NULL
        AND email <> ''
        AND blood_group = ANY($2::text[])
        AND phone <> $3
        AND (last_donated_at IS NULL OR last_donated_at <= now() - interval '90 days')
      ORDER BY last_donated_at NULLS FIRST, created_at ASC
      LIMIT $4`,
    [request.district, groups, request.contactPhone, limit],
  );
  return rows.map((row) => ({
    phone: row.phone,
    email: row.email,
    bloodGroup: row.blood_group,
    district: row.district,
  }));
}

export async function claimDonorEmailAlerts(
  requestId: string,
  targets: Array<{ phone: string; email: string }>,
): Promise<string[]> {
  if (targets.length === 0) return [];
  if (!(await ready())) return memClaimDonorEmailAlerts(requestId, targets);
  const phones = targets.map((t) => t.phone);
  const emails = targets.map((t) => t.email);
  const { rows } = await getPool().query<{ email: string }>(
    `INSERT INTO donor_email_alerts (id, request_id, phone, email)
     SELECT gen_random_uuid(), $1::uuid, t.phone, t.email
       FROM unnest($2::varchar[], $3::varchar[]) AS t(phone, email)
     ON CONFLICT (request_id, email) DO NOTHING
     RETURNING email`,
    [requestId, phones, emails],
  );
  return rows.map((row) => row.email);
}

export async function markDonorEmailAlert(
  requestId: string,
  email: string,
  ok: boolean,
  error?: string,
  messageId?: string | null,
): Promise<void> {
  if (!(await ready())) {
    memMarkDonorEmailAlert(requestId, email, ok, error, messageId);
    return;
  }
  await getPool().query(
    `UPDATE donor_email_alerts
        SET status = $3::varchar,
            error = $4,
            message_id = COALESCE($5, message_id)
      WHERE request_id = $1::uuid AND email = $2`,
    [
      requestId,
      email,
      ok ? "SENT" : "FAILED",
      error?.slice(0, 500) ?? null,
      messageId?.slice(0, 160) ?? null,
    ],
  );
}

export interface EmailAlertDeliverySummary {
  total: number;
  sent: number;
  failed: number;
}

export async function getEmailAlertDeliverySummary(): Promise<EmailAlertDeliverySummary> {
  if (!(await ready())) return memGetEmailAlertDeliverySummary();
  const { rows } = await getPool().query<{
    total: string;
    sent: string;
    failed: string;
  }>(
    `SELECT count(*)::text AS total,
            count(*) FILTER (WHERE status = 'SENT')::text AS sent,
            count(*) FILTER (WHERE status = 'FAILED')::text AS failed
       FROM donor_email_alerts`,
  );
  const row = rows[0];
  return {
    total: Number(row?.total ?? 0),
    sent: Number(row?.sent ?? 0),
    failed: Number(row?.failed ?? 0),
  };
}

/**
 * Claim a batch of donors for one request. The unique (request_id, phone) index
 * makes this idempotent: a retry, a double POST or a webhook replay can never
 * send the same donor a second alert for the same request.
 */
export async function claimDonorAlerts(
  requestId: string,
  phones: string[],
): Promise<string[]> {
  if (phones.length === 0) return [];
  if (!(await ready())) return memClaimDonorAlerts(requestId, phones);
  const { rows } = await getPool().query<{ phone: string }>(
    `INSERT INTO donor_alerts (id, request_id, phone)
     SELECT gen_random_uuid(), $1::uuid, t.phone
       FROM unnest($2::varchar[]) AS t(phone)
     ON CONFLICT (request_id, phone) DO NOTHING
     RETURNING phone`,
    [requestId, phones],
  );
  return rows.map((row) => row.phone);
}

export async function markDonorAlert(
  requestId: string,
  phone: string,
  ok: boolean,
  error?: string,
  messageId?: string | null,
): Promise<void> {
  if (!(await ready())) {
    memMarkDonorAlert(requestId, phone, ok, error, messageId);
    return;
  }
  await getPool().query(
    `UPDATE donor_alerts
        SET status = $3::varchar,
            error = $4,
            message_id = COALESCE($5, message_id),
            -- A successful (re)send supersedes any stale failed delivery status
            -- reported by Meta for the previous attempt.
            delivery_status = CASE WHEN $3::varchar = 'SENT' THEN NULL ELSE delivery_status END,
            delivery_error = CASE WHEN $3::varchar = 'SENT' THEN NULL ELSE delivery_error END,
            delivery_updated_at = CASE WHEN $3::varchar = 'SENT' THEN NULL ELSE delivery_updated_at END
      WHERE request_id = $1 AND phone = $2`,
    [
      requestId,
      phone,
      ok ? "SENT" : "FAILED",
      error?.slice(0, 500) ?? null,
      messageId?.slice(0, 120) ?? null,
    ],
  );
}

/**
 * Record that a donor who received an alert has offered (or declined) to donate.
 * Returns true when an alert row existed for this (request, donor).
 */
export async function recordDonorResponse(
  requestId: string,
  phone: string,
  response: "OFFERED" | "DECLINED",
): Promise<boolean> {
  if (!(await ready())) return memRecordDonorResponse(requestId, phone, response);
  const { rowCount } = await getPool().query(
    `UPDATE donor_alerts
        SET donor_response = $3::varchar,
            responded_at = now()
      WHERE request_id = $1::uuid AND phone = $2`,
    [requestId, phone, response],
  );
  return (rowCount ?? 0) > 0;
}

/**
 * Find the alert (and its request) a donor is responding to, by the Meta
 * message id of the alert we sent them. Returns null when we never sent that
 * message (or it has expired).
 */
export async function getDonorAlertByMessageId(
  messageId: string,
): Promise<{ requestId: string; phone: string } | null> {
  if (!(await ready())) return memGetDonorAlertByMessageId(messageId);
  const { rows } = await getPool().query<{ request_id: string; phone: string }>(
    `SELECT request_id, phone
       FROM donor_alerts
      WHERE message_id = $1
      LIMIT 1`,
    [messageId],
  );
  const row = rows[0];
  if (!row) return null;
  return { requestId: row.request_id, phone: row.phone };
}

/**
 * The most recent alert for a donor that is still on an ACTIVE request, used
 * when a donor replies without quoting the original alert message.
 */
export async function getLatestActiveAlertForDonor(
  phone: string,
): Promise<{
  requestId: string;
  phone: string;
  messageId: string | null;
  shortCode: string;
  requesterWaId: string | null;
  contactPhone: string;
  bloodGroup: string;
  hospitalName: string;
  city: string;
} | null> {
  if (!(await ready())) return memGetLatestActiveAlertForDonor(phone);
  const { rows } = await getPool().query<{
    request_id: string;
    phone: string;
    message_id: string | null;
    short_code: string;
    requester_wa_id: string | null;
    contact_phone: string;
    blood_group: string;
    hospital_name: string;
    city: string;
  }>(
    `SELECT da.request_id, da.phone, da.message_id,
            br.short_code, br.requester_wa_id, br.contact_phone,
            br.blood_group, br.hospital_name, br.city
       FROM donor_alerts da
       JOIN blood_requests br ON br.id = da.request_id
      WHERE da.phone = $1
        AND br.status = 'ACTIVE'
        AND br.expires_at > now()
      ORDER BY da.created_at DESC
      LIMIT 1`,
    [phone],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    requestId: row.request_id,
    phone: row.phone,
    messageId: row.message_id,
    shortCode: row.short_code,
    requesterWaId: row.requester_wa_id,
    contactPhone: row.contact_phone,
    bloodGroup: row.blood_group,
    hospitalName: row.hospital_name,
    city: row.city,
  };
}

/**
 * Donors who offered to donate for a request, oldest first.
 */
export async function listDonorResponses(
  requestId: string,
): Promise<Array<{ phone: string; respondedAt: string | null }>> {
  if (!(await ready())) return memListDonorResponses(requestId);
  const { rows } = await getPool().query<{
    phone: string;
    responded_at: Date | null;
  }>(
    `SELECT phone, responded_at
       FROM donor_alerts
      WHERE request_id = $1::uuid
        AND donor_response = 'OFFERED'
      ORDER BY responded_at ASC NULLS LAST`,
    [requestId],
  );
  return rows.map((row) => ({
    phone: row.phone,
    respondedAt: row.responded_at ? row.responded_at.toISOString() : null,
  }));
}

/**
 * Count of donors who offered to donate for a request.
 */
export async function countDonorResponses(requestId: string): Promise<number> {
  if (!(await ready())) return memCountDonorResponses(requestId);
  const { rows } = await getPool().query<{ count: string }>(
    `SELECT count(*)::text AS count
       FROM donor_alerts
      WHERE request_id = $1::uuid
        AND donor_response = 'OFFERED'`,
    [requestId],
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * Fetch a blood request by its primary key.
 */
export async function getRequestById(id: string): Promise<BloodRequest | null> {
  if (!(await ready())) return memGetRequestById(id);
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests WHERE id = $1::uuid LIMIT 1`,
    [id],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

/**
 * Record a `statuses` callback against the alert that produced the message.
 *
 * Meta retries callbacks and can deliver them out of order, so a status is
 * applied only when its timestamp is at least the one already stored: a replay
 * changes nothing and an older event never overwrites a newer one. The update
 * is matched by message id — the caller never passes a phone number or a body.
 */
export async function recordWhatsAppDelivery(input: {
  messageId: string;
  status: string;
  error: string | null;
  occurredAt: string;
}): Promise<boolean> {
  if (!(await ready())) return memRecordWhatsAppDelivery(input);
  const { rowCount } = await getPool().query(
    `UPDATE donor_alerts
        SET delivery_status = $2::varchar,
            delivery_error = $3,
            delivery_updated_at = $4::timestamptz
      WHERE message_id = $1
        AND (delivery_updated_at IS NULL OR delivery_updated_at <= $4::timestamptz)`,
    [
      input.messageId,
      input.status.slice(0, 12),
      input.error?.slice(0, 160) ?? null,
      input.occurredAt,
    ],
  );
  return (rowCount ?? 0) > 0;
}

export interface AlertDeliverySummary {
  tracked: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  /** Accepted by Meta but no status callback has arrived yet. */
  pending: number;
  lastFailure: { error: string | null; at: string } | null;
}

/**
 * Delivery counts for `/api/health`, so an operator can see a rejected template
 * alert without reading the database. Aggregate only: no phone number, message
 * body or message id leaves this function.
 */
export async function getAlertDeliverySummary(): Promise<AlertDeliverySummary> {
  if (!(await ready())) return memGetAlertDeliverySummary();
  const { rows } = await getPool().query<{
    tracked: string;
    sent: string;
    delivered: string;
    read: string;
    failed: string;
    pending: string;
    last_failure_error: string | null;
    last_failure_at: Date | null;
  }>(
    `SELECT
       count(*) FILTER (WHERE message_id IS NOT NULL)::text AS tracked,
       count(*) FILTER (WHERE delivery_status = 'sent')::text AS sent,
       count(*) FILTER (WHERE delivery_status = 'delivered')::text AS delivered,
       count(*) FILTER (WHERE delivery_status = 'read')::text AS read,
       count(*) FILTER (WHERE delivery_status = 'failed')::text AS failed,
       count(*) FILTER (WHERE message_id IS NOT NULL AND delivery_status IS NULL)::text AS pending,
       (SELECT delivery_error FROM donor_alerts
         WHERE delivery_status = 'failed'
         ORDER BY delivery_updated_at DESC NULLS LAST LIMIT 1) AS last_failure_error,
       (SELECT delivery_updated_at FROM donor_alerts
         WHERE delivery_status = 'failed'
         ORDER BY delivery_updated_at DESC NULLS LAST LIMIT 1) AS last_failure_at
     FROM donor_alerts`,
  );
  const row = rows[0];
  return {
    tracked: Number(row?.tracked ?? 0),
    sent: Number(row?.sent ?? 0),
    delivered: Number(row?.delivered ?? 0),
    read: Number(row?.read ?? 0),
    failed: Number(row?.failed ?? 0),
    pending: Number(row?.pending ?? 0),
    lastFailure:
      row?.last_failure_at
        ? {
            error: row.last_failure_error,
            at: iso(row.last_failure_at),
          }
        : null,
  };
}

export interface FailedDonorAlert {
  requestId: string;
  shortCode: string | null;
  requestStatus: string | null;
  phone: string;
  error: string | null;
  deliveryStatus: string | null;
  deliveryError: string | null;
  createdAt: string;
}

/** Failed donor alerts joined to their request, for an operator view. */
export async function listFailedDonorAlerts(
  limit = 50,
): Promise<FailedDonorAlert[]> {
  if (!(await ready())) return memListFailedDonorAlerts(limit);
  const { rows } = await getPool().query<{
    request_id: string;
    short_code: string | null;
    request_status: string | null;
    phone: string;
    error: string | null;
    delivery_status: string | null;
    delivery_error: string | null;
    created_at: Date;
  }>(
    `SELECT da.request_id,
            br.short_code,
            br.status AS request_status,
            da.phone,
            da.error,
            da.delivery_status,
            da.delivery_error,
            da.created_at
       FROM donor_alerts da
       LEFT JOIN blood_requests br ON br.id = da.request_id
      WHERE da.status = 'FAILED' OR da.delivery_status = 'failed'
      ORDER BY da.created_at DESC
      LIMIT $1`,
    [limit],
  );
  return rows.map((row) => ({
    requestId: row.request_id,
    shortCode: row.short_code,
    requestStatus: row.request_status,
    phone: row.phone,
    error: row.error,
    deliveryStatus: row.delivery_status,
    deliveryError: row.delivery_error,
    createdAt: iso(row.created_at),
  }));
}

/** Failed alerts for still-active requests, so they can be retried. */
export async function listRetryableDonorAlerts(
  limit = 50,
): Promise<Array<{
  requestId: string;
  shortCode: string;
  phone: string;
  waId: string | null;
  bloodGroup: string;
  unitsNeeded: number;
  hospitalName: string;
  city: string;
  origin: string;
}>> {
  if (!(await ready())) return memListRetryableDonorAlerts(limit);
  const { rows } = await getPool().query<{
    request_id: string;
    short_code: string;
    phone: string;
    wa_id: string | null;
    blood_group: string;
    units_needed: number;
    hospital_name: string;
    city: string;
  }>(
    `SELECT da.request_id,
            br.short_code,
            da.phone,
            d.wa_id,
            br.blood_group,
            br.units_needed,
            br.hospital_name,
            br.city
       FROM donor_alerts da
       JOIN blood_requests br ON br.id = da.request_id
       LEFT JOIN donors d ON d.phone = da.phone
      WHERE br.status = 'ACTIVE'
        AND br.expires_at > now()
        AND (da.status = 'FAILED' OR da.delivery_status = 'failed')
      ORDER BY da.created_at ASC
      LIMIT $1`,
    [limit],
  );
  return rows.map((row) => ({
    requestId: row.request_id,
    shortCode: row.short_code,
    phone: row.phone,
    waId: row.wa_id,
    bloodGroup: row.blood_group,
    unitsNeeded: row.units_needed,
    hospitalName: row.hospital_name,
    city: row.city,
    origin: "",
  }));
}

// --- Abuse reports ---------------------------------------------------------

export interface AbuseReportInput {
  requestId: string;
  shortCode: string;
  reason: string;
  details: string | null;
  reporterPhone: string | null;
  /** Normalised reporter identity: their number, or their address if anonymous. */
  reporterKey: string;
}

/** Record one report. Returns false when this reporter already reported it. */
export async function recordAbuseReport(
  input: AbuseReportInput,
): Promise<boolean> {
  if (!(await ready())) return memRecordAbuseReport(input);
  const { rowCount } = await getPool().query(
    `INSERT INTO abuse_reports (
       id, request_id, short_code, reason, details, reporter_phone, reporter_key
     ) VALUES (gen_random_uuid(), $1, upper($2), $3, $4, $5, $6)
     ON CONFLICT (upper(short_code), reporter_key) DO NOTHING`,
    [
      input.requestId,
      input.shortCode,
      input.reason,
      input.details?.slice(0, 500) ?? null,
      input.reporterPhone,
      input.reporterKey,
    ],
  );
  return (rowCount ?? 0) > 0;
}

/** Distinct reporters, not raw rows, decide when a request is taken down. */
export async function countAbuseReports(shortCode: string): Promise<number> {
  if (!(await ready())) return memCountAbuseReports(shortCode);
  const { rows } = await getPool().query<{ reports: string }>(
    `SELECT count(DISTINCT reporter_key)::text AS reports
       FROM abuse_reports WHERE upper(short_code) = upper($1)`,
    [shortCode],
  );
  return Number(rows[0]?.reports ?? 0);
}

/** Hide an abusive/fake request: CANCELLED closes it and hides its number. */
export async function cancelForAbuse(shortCode: string): Promise<boolean> {
  if (!(await ready())) return memCancelForAbuse(shortCode);
  const { rowCount } = await getPool().query(
    `UPDATE blood_requests
        SET status = 'CANCELLED'
      WHERE upper(short_code) = upper($1) AND status = 'ACTIVE'`,
    [shortCode],
  );
  return (rowCount ?? 0) > 0;
}

export interface AbuseReportRow {
  shortCode: string;
  reason: string;
  details: string | null;
  reporterPhone: string | null;
  createdAt: string;
}

/** Moderator view of reports, newest first. */
export async function listAbuseReports(
  shortCode?: string,
  limit = 100,
): Promise<AbuseReportRow[]> {
  if (!(await ready())) return memListAbuseReports(shortCode, limit);
  const { rows } = await getPool().query<{
    short_code: string;
    reason: string;
    details: string | null;
    reporter_phone: string | null;
    created_at: Date;
  }>(
    `SELECT short_code, reason, details, reporter_phone, created_at
       FROM abuse_reports
      ${shortCode ? "WHERE upper(short_code) = upper($2)" : ""}
      ORDER BY created_at DESC
      LIMIT $1`,
    shortCode ? [limit, shortCode] : [limit],
  );
  return rows.map((row) => ({
    shortCode: row.short_code,
    reason: row.reason,
    details: row.details,
    reporterPhone: row.reporter_phone,
    createdAt: iso(row.created_at),
  }));
}

export async function getStats() {
  if (!(await ready())) return memGetStats();
  const { rows } = await getPool().query<{
    active_requests: string;
    critical_requests: string;
    closed_requests: string;
    fulfilled_total: string;
    donors: string;
    available_donors: string;
    districts_covered: string;
  }>(
    `SELECT
       count(*) FILTER (WHERE status = 'ACTIVE' AND expires_at > now())::text AS active_requests,
       count(*) FILTER (WHERE status = 'ACTIVE' AND expires_at > now() AND urgency = 'CRITICAL')::text AS critical_requests,
       count(*) FILTER (WHERE NOT (status = 'ACTIVE' AND expires_at > now()))::text AS closed_requests,
       count(*) FILTER (WHERE status = 'FULFILLED')::text AS fulfilled_total,
       (SELECT count(*) FROM donors)::text AS donors,
       (SELECT count(*) FROM donors WHERE is_available)::text AS available_donors,
       (SELECT count(DISTINCT district) FROM blood_requests)::text AS districts_covered
     FROM blood_requests`,
  );
  const row = rows[0];
  return {
    activeRequests: Number(row?.active_requests ?? 0),
    criticalRequests: Number(row?.critical_requests ?? 0),
    closedRequests: Number(row?.closed_requests ?? 0),
    donors: Number(row?.donors ?? 0),
    availableDonors: Number(row?.available_donors ?? 0),
    districtsCovered: Number(row?.districts_covered ?? 0),
    fulfilledTotal: Number(row?.fulfilled_total ?? 0),
  };
}

export interface FulfilledTrendPoint {
  date: string;
  count: number;
}

export async function getFulfilledTrend(
  days = 30,
): Promise<FulfilledTrendPoint[]> {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  if (!(await ready())) return memGetFulfilledTrend(safeDays);

  const { rows } = await getPool().query<{ day: string; count: string }>(
    `WITH series AS (
       SELECT generate_series(
         (CURRENT_DATE - ($1::integer - 1) * interval '1 day')::date,
         CURRENT_DATE,
         interval '1 day'
       )::date AS day
     )
     SELECT to_char(s.day, 'YYYY-MM-DD') AS day,
            count(br.id)::text AS count
       FROM series s
       LEFT JOIN blood_requests br
         ON br.status = 'FULFILLED'
        AND br.fulfilled_at IS NOT NULL
        AND (br.fulfilled_at AT TIME ZONE 'UTC')::date = s.day
      GROUP BY s.day
      ORDER BY s.day ASC`,
    [safeDays],
  );

  return rows.map((row) => ({
    date: row.day,
    count: Number(row.count ?? 0),
  }));
}