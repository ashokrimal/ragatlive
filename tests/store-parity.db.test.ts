import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";
import {
  memCreateRequest,
  memGetDonorByPhone,
  memGetRequestByCode,
  memListAlertCandidates,
  memRegisterDonor,
  memSetRequestStatus,
  memUpdateRequestManage,
} from "../src/server/db/memory";

/**
 * Several rules exist twice: once as SQL in `repositories/` and once in
 * `memory.ts`. A test that uses one store cannot see the two drift apart.
 *
 * This file runs one list of scenarios against both. The Postgres adapter calls
 * the public repository functions after `DATABASE_URL` points at
 * `TEST_DATABASE_URL`. The memory adapter calls the `mem*` functions directly.
 * Both live in one process, so a difference shows up as a failed scenario
 * rather than a difference between two test runs.
 *
 * Skipped unless `TEST_DATABASE_URL` is set. CI provides a postgres service.
 */
const url = process.env.TEST_DATABASE_URL?.trim();
const skip = url ? false : "TEST_DATABASE_URL is not set";

type CreateInput = Parameters<typeof memCreateRequest>[0];
type RequestPatch = Parameters<typeof memUpdateRequestManage>[1];
type RegisterInput = Parameters<typeof memRegisterDonor>[0];
type Donor = Awaited<ReturnType<typeof memRegisterDonor>>;
type Request = Awaited<ReturnType<typeof memCreateRequest>>;
type Candidate = ReturnType<typeof memListAlertCandidates>[number];

interface Store {
  readonly label: string;
  reset(): Promise<void>;
  createRequest(input: CreateInput): Promise<Request>;
  getRequestByCode(code: string): Promise<Request | null>;
  setRequestStatus(code: string, status: Request["status"]): Promise<Request | null>;
  updateRequestManage(code: string, patch: RequestPatch): Promise<Request | null>;
  registerDonor(input: RegisterInput): Promise<Donor>;
  getDonorByPhone(phone: string): Promise<Donor | null>;
  listAlertCandidates(request: Request, limit: number): Promise<Candidate[]>;
}

let db: typeof import("../src/server/db");
let admin: Pool;
let stores: Record<"memory" | "postgres", Store>;

let phoneSeq = 0;

/** A fresh Nepali number for every scenario and store, so rows do not mix. */
function nextPhone(): string {
  phoneSeq += 1;
  return `+97798100${String(phoneSeq).padStart(5, "0")}`;
}

const memoryStore: Store = {
  label: "memory",
  async reset() {
    // `memory.ts` keeps one store on globalThis with an `??=` initialiser.
    delete (globalThis as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb;
  },
  async createRequest(input) {
    return memCreateRequest(input);
  },
  async getRequestByCode(code) {
    return memGetRequestByCode(code);
  },
  async setRequestStatus(code, status) {
    return memSetRequestStatus(code, status);
  },
  async updateRequestManage(code, patch) {
    return memUpdateRequestManage(code, patch);
  },
  async registerDonor(input) {
    return memRegisterDonor(input);
  },
  async getDonorByPhone(phone) {
    return memGetDonorByPhone(phone);
  },
  async listAlertCandidates(request, limit) {
    return memListAlertCandidates(request, limit);
  },
};

function postgresStore(): Store {
  return {
    label: "postgres",
    async reset() {
      await admin.query(
        `TRUNCATE blood_requests, donors, donor_offers, abuse_reports,
                  contact_relays, donor_alerts, donor_email_alerts CASCADE`,
      );
    },
    createRequest: (input) => db.createRequest(input),
    getRequestByCode: (code) => db.getRequestByCode(code),
    setRequestStatus: (code, status) => db.setRequestStatus(code, status),
    updateRequestManage: (code, patch) => db.updateRequestManage(code, patch),
    registerDonor: (input) => db.registerDonor(input),
    getDonorByPhone: (phone) => db.getDonorByPhone(phone),
    listAlertCandidates: (request, limit) => db.listAlertCandidates(request, limit),
  };
}

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL_POOLED = url;
  process.env.DATABASE_URL = url;
  db = await import("../src/server/db");
  admin = new Pool({ connectionString: url, max: 1, ssl: false });
  // The first public call creates the schema; truncating before it fails.
  await db.countActiveRequestsForPhone("+9779800000000");
  stores = { memory: memoryStore, postgres: postgresStore() };
});

beforeEach(async () => {
  if (skip) return;
  await Promise.all([stores.memory.reset(), stores.postgres.reset()]);
});

after(async () => {
  if (skip) return;
  await admin.end();
});

const scenarios: Array<{ name: string; run(store: Store): Promise<void> }> = [
  {
    name: "clamps units to 1 to 10 and defaults the urgency",
    async run(store) {
      const many = await store.createRequest({
        bloodGroup: "O+",
        unitsNeeded: 99,
        hospitalName: "Manmohan Cardiothoracic Centre",
        city: "Kathmandu",
        district: "Kathmandu",
        contactPhone: nextPhone(),
      });
      assert.equal(many.unitsNeeded, 10);

      const none = await store.createRequest({
        bloodGroup: "O+",
        unitsNeeded: 0,
        hospitalName: "Manmohan Cardiothoracic Centre",
        city: "Kathmandu",
        district: "Kathmandu",
        contactPhone: nextPhone(),
      });
      assert.equal(none.unitsNeeded, 1);
      assert.equal(none.urgency, "URGENT");
      assert.equal(none.unitsArranged, 0);
      assert.equal(none.status, "ACTIVE");
    },
  },
  {
    name: "finds a short code whatever its letter case, and misses an unknown one",
    async run(store) {
      const created = await store.createRequest({
        bloodGroup: "A+",
        hospitalName: "Patan Hospital",
        city: "Lalitpur",
        district: "Lalitpur",
        contactPhone: nextPhone(),
      });

      const lower = await store.getRequestByCode(created.shortCode.toLowerCase());
      assert.equal(lower?.id, created.id);

      const missing = await store.getRequestByCode("ZZZZZZ");
      assert.equal(missing, null);
    },
  },
  {
    name: "closing a request purges the contact details and stamps the time",
    async run(store) {
      const created = await store.createRequest({
        bloodGroup: "B+",
        patientName: "Sita Rai",
        notes: "call after 6pm",
        hospitalName: "Bir Hospital",
        city: "Kathmandu",
        district: "Kathmandu",
        contactPhone: nextPhone(),
      });

      const closed = await store.setRequestStatus(created.shortCode, "FULFILLED");
      assert.ok(closed);
      assert.equal(closed.status, "FULFILLED");
      assert.ok(closed.fulfilledAt, "fulfilledAt is stamped");
      assert.equal(closed.contactPhone, "purged");
      assert.equal(closed.patientName, null);
      assert.equal(closed.notes, null);

      const stored = await store.getRequestByCode(created.shortCode);
      assert.equal(stored?.contactPhone, "purged");
    },
  },
  {
    name: "units arranged cannot pass units needed, and a closed request cannot be managed",
    async run(store) {
      const created = await store.createRequest({
        bloodGroup: "AB+",
        unitsNeeded: 2,
        hospitalName: "Teaching Hospital",
        city: "Kathmandu",
        district: "Kathmandu",
        contactPhone: nextPhone(),
      });

      const updated = await store.updateRequestManage(created.shortCode, {
        unitsNeeded: 2,
        unitsArranged: 99,
      });
      assert.equal(updated?.unitsArranged, 2);

      await store.setRequestStatus(created.shortCode, "CANCELLED");
      const blocked = await store.updateRequestManage(created.shortCode, {
        unitsNeeded: 5,
      });
      assert.equal(blocked, null);
    },
  },
  {
    name: "registering the same phone twice keeps one donor and one code",
    async run(store) {
      const phone = nextPhone();
      const first = await store.registerDonor({
        name: "Hari Thapa",
        bloodGroup: "O+",
        phone,
        city: "Kathmandu",
        district: "Kathmandu",
      });
      assert.ok(first.donorCode);

      const second = await store.registerDonor({
        name: "Hari Thapa",
        bloodGroup: "O+",
        phone,
        city: "Pokhara",
        district: "Kaski",
      });

      assert.equal(second.id, first.id);
      assert.equal(second.donorCode, first.donorCode);
      assert.equal(second.city, "Pokhara");
      assert.equal(second.district, "Kaski");

      const found = await store.getDonorByPhone(phone);
      assert.equal(found?.id, first.id);
    },
  },
  {
    name: "does not alert a donor who gave blood in the last 90 days",
    async run(store) {
      const district = "Mustang";
      const recentPhone = nextPhone();
      const readyPhone = nextPhone();

      await store.registerDonor({
        name: "Recent donor",
        bloodGroup: "O+",
        phone: recentPhone,
        city: "Jomsom",
        district,
        lastDonatedAt: new Date(Date.now() - 30 * 86_400_000).toISOString(),
      });
      await store.registerDonor({
        name: "Ready donor",
        bloodGroup: "O+",
        phone: readyPhone,
        city: "Jomsom",
        district,
      });

      const request = await store.createRequest({
        bloodGroup: "O+",
        hospitalName: "District Hospital",
        city: "Jomsom",
        district,
        contactPhone: nextPhone(),
      });

      const candidates = await store.listAlertCandidates(request, 10);
      const phones = candidates.map((candidate) => candidate.phone);
      assert.ok(phones.includes(readyPhone), "a donor past the cooldown is alerted");
      assert.ok(!phones.includes(recentPhone), "the 90-day cooldown is kept");
    },
  },
];

for (const scenario of scenarios) {
  for (const label of ["memory", "postgres"] as const) {
    test(`${scenario.name} · ${label}`, { skip }, async () => {
      await scenario.run(stores[label]);
    });
  }
}
