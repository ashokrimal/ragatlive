import assert from "node:assert/strict";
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
 * One list of rules that exist twice: once as SQL in `repositories/` and once
 * in `memory.ts`. A test that uses one store cannot see the two drift apart.
 *
 * Each scenario runs against a `Store`. `store-parity.test.ts` runs them on
 * memory and needs no database. `store-parity.db.test.ts` runs the same list
 * on PostgreSQL and skips without `TEST_DATABASE_URL`.
 */

export type CreateInput = Parameters<typeof memCreateRequest>[0];
export type RequestPatch = Parameters<typeof memUpdateRequestManage>[1];
export type RegisterInput = Parameters<typeof memRegisterDonor>[0];
export type Donor = Awaited<ReturnType<typeof memRegisterDonor>>;
export type Request = Awaited<ReturnType<typeof memCreateRequest>>;
export type Candidate = ReturnType<typeof memListAlertCandidates>[number];

export interface Store {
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

let phoneSeq = 0;

/** A fresh Nepali number for every scenario, so rows do not mix. */
export function nextPhone(): string {
  phoneSeq += 1;
  return `+97798100${String(phoneSeq).padStart(5, "0")}`;
}

export const memoryStore: Store = {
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

export const scenarios: Array<{ name: string; run(store: Store): Promise<void> }> = [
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
