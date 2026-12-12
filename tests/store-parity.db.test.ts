import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";
import { scenarios, type Store } from "./store-parity.scenarios";

/**
 * The Postgres half of the store parity list. `store-parity.test.ts` runs the
 * same list on memory with no database, so the two stores are compared by
 * running one list twice.
 *
 * Skipped unless `TEST_DATABASE_URL` is set. CI provides a postgres service.
 */
const url = process.env.TEST_DATABASE_URL?.trim();
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db: typeof import("../src/server/db");
let admin: Pool;
let postgres: Store;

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
  postgres = postgresStore();
});

beforeEach(async () => {
  if (skip) return;
  await postgres.reset();
});

after(async () => {
  if (skip) return;
  await admin.end();
});

for (const scenario of scenarios) {
  test(`${scenario.name} · postgres`, { skip }, async () => {
    await scenario.run(postgres);
  });
}
