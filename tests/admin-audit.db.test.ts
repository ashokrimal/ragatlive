import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";

const url = process.env.TEST_DATABASE_URL?.trim();
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db: typeof import("../src/server/db");
let adminModule: typeof import("../src/server/auth/admin");
let admin: Pool;

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL_POOLED = url;
  process.env.DATABASE_URL = url;
  db = await import("../src/server/db");
  adminModule = await import("../src/server/auth/admin");
  admin = new Pool({ connectionString: url, max: 1, ssl: false });
  await db.countActiveRequestsForPhone("9800000000");
});

beforeEach(async () => {
  if (skip) return;
  await admin.query("TRUNCATE admin_audit_log");
  adminModule.clearAdminAuditLog();
});

after(async () => {
  if (skip) return;
  await admin.end();
});

test("admin audit action is written to and read from PostgreSQL", { skip }, async () => {
  await adminModule.recordAdminAction("admin@example.com", "hospital.add", "h-1", {
    name: "Test",
  });

  const stored = await db.listAdminAudit(10);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].actor, "admin@example.com");
  assert.equal(stored[0].action, "hospital.add");
  assert.equal(stored[0].target, "h-1");
});