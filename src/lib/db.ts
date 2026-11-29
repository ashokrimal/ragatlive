import { promises as fs } from "node:fs";
import path from "node:path";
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
import { makeId, makeShortCode } from "./utils";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const REQUEST_TTL_HOURS = 24;

type GlobalCache = {
  db?: Database;
  queue?: Promise<unknown>;
};

const globalCache = globalThis as unknown as { __ragatLive?: GlobalCache };
const cache: GlobalCache = (globalCache.__ragatLive ??= {});
let writeQueue: Promise<unknown> = cache.queue ?? Promise.resolve();

async function persist(db: Database) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, DB_FILE);
}

function save(db: Database) {
  writeQueue = writeQueue
    .catch(() => undefined)
    .then(() => persist(db))
    .catch((error) => {
      console.error("[ragatlive] failed to persist database", error);
    });
  cache.queue = writeQueue;
  return writeQueue;
}

async function load(): Promise<Database> {
  if (cache.db) return cache.db;

  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Database;
    parsed.sessions ??= {};
    parsed.messages ??= [];
    cache.db = parsed;
  } catch {
    const seeded = createSeedDatabase();
    cache.db = seeded;
    await save(seeded);
  }

  return cache.db;
}

/** Expire stale ACTIVE requests (24h TTL). Mutates in memory; caller persists. */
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

async function read(): Promise<Database> {
  const db = await load();
  if (expireStaleRequests(db)) await save(db);
  return db;
}

export async function listRequests(): Promise<BloodRequest[]> {
  const db = await read();
  return [...db.requests].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getRequestByCode(code: string): Promise<BloodRequest | null> {
  const db = await read();
  const normalized = code.trim().toUpperCase();
  return (
    db.requests.find((r) => r.shortCode.toUpperCase() === normalized) ?? null
  );
}

export async function getActiveRequestForWaId(
  waId: string,
): Promise<BloodRequest | null> {
  const db = await read();
  return (
    db.requests.find(
      (r) => r.requesterWaId === waId && r.status === "ACTIVE",
    ) ?? null
  );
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
  const db = await read();
  const taken = new Set(db.requests.map((r) => r.shortCode));
  const now = new Date();
  const request: BloodRequest = {
    id: makeId(),
    shortCode: makeShortCode(taken),
    bloodGroup: input.bloodGroup,
    unitsNeeded: Math.min(10, Math.max(1, input.unitsNeeded ?? 1)),
    urgency: input.urgency ?? "URGENT",
    patientName: input.patientName?.trim() || null,
    hospitalName: input.hospitalName.trim(),
    city: input.city.trim(),
    district: input.district.trim(),
    contactPhone: input.contactPhone,
    requesterWaId: input.requesterWaId ?? input.contactPhone,
    status: "ACTIVE",
    source: input.source ?? "WEB",
    notes: input.notes?.trim() || null,
    createdAt: now.toISOString(),
    fulfilledAt: null,
    expiresAt: new Date(
      now.getTime() + REQUEST_TTL_HOURS * 3600_000,
    ).toISOString(),
  };

  db.requests.unshift(request);
  await save(db);
  return request;
}

export async function setRequestStatus(
  code: string,
  status: RequestStatus,
): Promise<BloodRequest | null> {
  const db = await read();
  const request = db.requests.find(
    (r) => r.shortCode.toUpperCase() === code.trim().toUpperCase(),
  );
  if (!request) return null;

  request.status = status;
  request.fulfilledAt = status === "FULFILLED" ? new Date().toISOString() : null;
  await save(db);
  return request;
}

export async function listDonors(): Promise<Donor[]> {
  const db = await read();
  return [...db.donors].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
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
  const db = await read();
  const existing = db.donors.find((d) => d.phone === input.phone);
  const now = new Date().toISOString();

  if (existing) {
    existing.name = input.name || existing.name;
    existing.bloodGroup = input.bloodGroup;
    existing.city = input.city;
    existing.district = input.district;
    existing.waId = input.waId ?? existing.waId;
    existing.isAvailable = true;
    if (input.lastDonatedAt !== undefined) {
      existing.lastDonatedAt = input.lastDonatedAt;
    }
    await save(db);
    return existing;
  }

  const donor: Donor = {
    id: makeId(),
    name: input.name.trim() || "Volunteer donor",
    bloodGroup: input.bloodGroup,
    phone: input.phone,
    waId: input.waId ?? input.phone,
    city: input.city,
    district: input.district,
    isAvailable: true,
    lastDonatedAt: input.lastDonatedAt ?? null,
    createdAt: now,
  };
  db.donors.unshift(donor);
  await save(db);
  return donor;
}

export async function setDonorAvailability(
  phone: string,
  isAvailable: boolean,
): Promise<Donor | null> {
  const db = await read();
  const donor = db.donors.find(
    (d) => d.phone === phone || d.waId === phone,
  );
  if (!donor) return null;
  donor.isAvailable = isAvailable;
  await save(db);
  return donor;
}

export async function getSession(
  waId: string,
): Promise<WhatsAppSession | null> {
  const db = await read();
  return db.sessions[waId] ?? null;
}

export async function saveSession(
  waId: string,
  intent: WhatsAppSession["currentIntent"],
  draftPayload: Record<string, unknown>,
): Promise<void> {
  const db = await read();
  db.sessions[waId] = {
    waId,
    currentIntent: intent,
    draftPayload,
    updatedAt: new Date().toISOString(),
  };
  await save(db);
}

export async function clearSession(waId: string): Promise<void> {
  const db = await read();
  delete db.sessions[waId];
  await save(db);
}

export async function logMessage(
  waId: string,
  direction: MessageLog["direction"],
  body: string,
): Promise<void> {
  const db = await read();
  db.messages.push({
    id: makeId(),
    waId,
    direction,
    body,
    createdAt: new Date().toISOString(),
  });
  if (db.messages.length > 500) db.messages.splice(0, db.messages.length - 500);
  await save(db);
}

export async function expireStale(): Promise<number> {
  const db = await load();
  let count = 0;
  for (const request of db.requests) {
    if (
      request.status === "ACTIVE" &&
      new Date(request.expiresAt).getTime() <= Date.now()
    ) {
      request.status = "EXPIRED";
      count++;
    }
  }
  if (count > 0) await save(db);
  return count;
}

export async function getStats() {
  const db = await read();
  const active = db.requests.filter((r) => r.status === "ACTIVE");
  return {
    activeRequests: active.length,
    criticalRequests: active.filter((r) => r.urgency === "CRITICAL").length,
    donors: db.donors.length,
    availableDonors: db.donors.filter((d) => d.isAvailable).length,
    districtsCovered: new Set(db.requests.map((r) => r.district)).size,
    fulfilledTotal: db.requests.filter((r) => r.status === "FULFILLED").length,
  };
}
