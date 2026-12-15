import { Pool } from "pg";
import { normalizeSchedule } from "@/shared/availability";
import { resolveRequestStatus } from "@/shared/request-filters";
import type {
  BloodGroup,
  BloodRequest,
  Donor,
  MessageLog,
  RequestSource,
  RequestStatus,
  Urgency,
  WhatsAppSession,
} from "@/shared/types";
import { DEFAULT_COUNTRY_CODE } from "@/data/countries";
import { databaseUrl, isProduction } from "@/config/env";
import { SCHEMA_SQL } from "./schema";

type GlobalState = {
  pool?: Pool;
  ready?: Promise<boolean>;
  memoryWarned?: boolean;
};

const state: GlobalState = ((
  globalThis as unknown as { __ragatLiveDb?: GlobalState }
).__ragatLiveDb ??= {});

type SslConfig = false | { rejectUnauthorized: boolean; ca?: string };

let insecureTlsWarned = false;

/** CA bundle from PG_SSL_CA, when the operator supplies one. */
function caFromEnv(): string | undefined {
  const pem = process.env.PG_SSL_CA?.trim();
  return pem ? pem : undefined;
}

/**
 * TLS settings for the pool. The server certificate is verified by default.
 * A managed host that cannot present a trusted certificate needs `PG_SSL_CA`
 * with its CA, or the explicit `PG_TLS_INSECURE=1` opt-in.
 *
 * `verify-ca` and `require` also verify here: node checks the certificate
 * chain and the host name together, so a provider with a private CA must set
 * `PG_SSL_CA` instead of turning verification off.
 */
export function sslFor(url: string): SslConfig {
  let mode: string | null = null;
  try {
    mode = new URL(url).searchParams.get("sslmode");
  } catch {
    mode = null;
  }
  if (mode === "disable") return false;
  // Local Postgres does not need TLS unless the URL asks for it.
  if (!mode && /@(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\//i.test(url)) {
    return false;
  }
  if (process.env.PG_TLS_INSECURE === "1") {
    if (!insecureTlsWarned) {
      insecureTlsWarned = true;
      console.warn(
        "[ragatlive] PG_TLS_INSECURE=1 — the Postgres TLS certificate is not verified.",
      );
    }
    return { rejectUnauthorized: false };
  }
  const ca = caFromEnv();
  return ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: true };
}

export function getPool(): Pool {
  if (state.pool) return state.pool;
  const url = databaseUrl();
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

/**
 * Create the tables once per process. Development and tests may fall back to
 * memory; production must fail loudly instead of losing requests and donors.
 */
async function initialize(): Promise<boolean> {
  if (!databaseUrl()) {
    if (isProduction()) {
      throw new Error(
        "Production requires PostgreSQL. Set DATABASE_URL_POOLED or DATABASE_URL; the in-memory store is only for local development and tests.",
      );
    }
    warnMemoryFallback("DATABASE_URL not set");
    return false;
  }
  try {
    await getPool().query(SCHEMA_SQL);
    return true;
  } catch (error) {
    const reason = (error as Error).message;
    if (isProduction()) {
      throw new Error(`Production requires PostgreSQL, but the database is unreachable: ${reason}`);
    }
    warnMemoryFallback(reason);
    return false;
  }
}

export function ready(): Promise<boolean> {
  if (!state.ready) {
    state.ready = initialize().catch((error) => {
      // A transient outage must not poison the process until the next cold
      // start. Clear the rejected promise so the next call retries.
      state.ready = undefined;
      throw error;
    });
  }
  return state.ready;
}

export interface PoolStats {
  total: number;
  idle: number;
  waiting: number;
}

/** Connection-pool counts for `/api/health`; safe to expose. */
export function poolStats(): PoolStats | null {
  if (!state.pool) return null;
  return {
    total: state.pool.totalCount,
    idle: state.pool.idleCount,
    waiting: state.pool.waitingCount,
  };
}

export interface RequestRow {
  id: string;
  short_code: string;
  blood_group: BloodGroup;
  units_needed: number;
  units_arranged: number;
  urgency: Urgency;
  patient_name: string | null;
  hospital_name: string;
  city: string;
  district: string;
  contact_phone: string;
  country_code?: string | null;
  requester_wa_id: string | null;
  status: RequestStatus;
  source: RequestSource;
  notes: string | null;
  created_at: Date;
  fulfilled_at: Date | null;
  expires_at: Date;
  hospital_verified?: boolean;
  phone_verified?: boolean;
  close_token_hash?: string | null;
  renewal_reminder_sent_at?: Date | null;
  renew_token_hash?: string | null;
  renewal_claim_expires_at?: Date | null;
  renewed_at?: Date | null;
  /** Present on list queries: the filtered row count from `count(*) OVER ()`. */
  total_count?: string;
}

export interface DonorRow {
  id: string;
  donor_code?: string | null;
  name: string;
  blood_group: BloodGroup;
  phone: string;
  wa_id: string | null;
  discord_user_id: string | null;
  telegram_user_id: string | null;
  alert_platform: string | null;
  email: string | null;
  email_opt_in: boolean;
  whatsapp_opt_in: boolean;
  sms_opt_in?: boolean;
  predictive_opt_in?: boolean;
  alert_districts: string[] | null;
  alert_blood_groups: string[] | null;
  city: string;
  district: string;
  country_code?: string | null;
  is_available: boolean;
  availability_schedule?: unknown;
  availability_updated_at?: Date | null;
  last_donated_at: Date | null;
  created_at: Date;
  location_consent?: boolean;
  location_lat?: number | null;
  location_lng?: number | null;
  public_listed?: boolean;
  donation_count?: number;
  last_confirmed_at?: Date | null;
  visibility_prompted_at?: Date | null;
  phone_verified_at?: Date | null;
  email_verified_at?: Date | null;
}

export interface SessionRow {
  wa_id: string;
  current_intent: WhatsAppSession["currentIntent"];
  draft_payload: Record<string, unknown>;
  updated_at: Date;
}

export interface MessageRow {
  id: string;
  wa_id: string;
  direction: MessageLog["direction"];
  body: string;
  created_at: Date;
}

export function iso(value: Date | string): string {
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

export function mapRequest(row: RequestRow): BloodRequest {
  return {
    id: row.id,
    shortCode: row.short_code,
    bloodGroup: row.blood_group,
    unitsNeeded: row.units_needed,
    unitsArranged: row.units_arranged ?? 0,
    urgency: row.urgency,
    patientName: row.patient_name,
    hospitalName: row.hospital_name,
    city: row.city,
    district: row.district,
    contactPhone: row.contact_phone,
    countryCode: row.country_code ?? DEFAULT_COUNTRY_CODE,
    requesterWaId: row.requester_wa_id,
    status: resolveRequestStatus(row.status, row.expires_at),
    source: row.source,
    notes: row.notes,
    createdAt: iso(row.created_at),
    fulfilledAt: row.fulfilled_at ? iso(row.fulfilled_at) : null,
    expiresAt: iso(row.expires_at),
    hospitalVerified: Boolean(row.hospital_verified),
    phoneVerified: Boolean(row.phone_verified),
    closeTokenHash: row.close_token_hash ?? null,
    renewalReminderSentAt: row.renewal_reminder_sent_at
      ? iso(row.renewal_reminder_sent_at)
      : null,
    renewTokenHash: row.renew_token_hash ?? null,
    renewalClaimExpiresAt: row.renewal_claim_expires_at
      ? iso(row.renewal_claim_expires_at)
      : null,
    renewedAt: row.renewed_at ? iso(row.renewed_at) : null,
  };
}

export function mapDonor(row: DonorRow): Donor {
  return {
    id: row.id,
    donorCode: row.donor_code ?? null,
    name: row.name,
    bloodGroup: row.blood_group,
    phone: row.phone,
    waId: row.wa_id,
    discordUserId: row.discord_user_id ?? null,
    telegramUserId: row.telegram_user_id ?? null,
    email: row.email ?? null,
    emailOptIn: Boolean(row.email_opt_in),
    whatsappOptIn: row.whatsapp_opt_in ?? true,
    smsOptIn: Boolean(row.sms_opt_in),
    predictiveOptIn: Boolean(row.predictive_opt_in),
    alertPlatform: (row.alert_platform as Donor["alertPlatform"]) ?? null,
    alertDistricts: row.alert_districts ?? [],
    alertBloodGroups: row.alert_blood_groups ?? [],
    city: row.city,
    district: row.district,
    countryCode: row.country_code ?? DEFAULT_COUNTRY_CODE,
    isAvailable: row.is_available,
    availabilitySchedule: normalizeSchedule(row.availability_schedule ?? []),
    availabilityUpdatedAt: row.availability_updated_at
      ? iso(row.availability_updated_at)
      : null,
    lastDonatedAt: row.last_donated_at ? iso(row.last_donated_at) : null,
    createdAt: iso(row.created_at),
    locationConsent: Boolean(row.location_consent),
    locationLat: row.location_lat ?? null,
    locationLng: row.location_lng ?? null,
    publicListed: Boolean(row.public_listed),
    donationCount: row.donation_count ?? 0,
    lastConfirmedAt: row.last_confirmed_at
      ? iso(row.last_confirmed_at)
      : undefined,
    phoneVerified: Boolean(row.phone_verified_at),
    emailVerified: Boolean(row.email_verified_at),
  };
}
