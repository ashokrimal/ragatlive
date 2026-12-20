import assert from "node:assert/strict";
import test from "node:test";

import {
  clearAdminAuditLog,
  getAdminAuditLog,
  recordAdminAction,
} from "../src/server/auth/admin";
import { listAdminAudit } from "../src/server/db";
import { memResetStore } from "../src/server/db/memory";

test("recordAdminAction writes to memory audit log and persists fallback", async () => {
  memResetStore();
  clearAdminAuditLog();

  recordAdminAction("admin@example.com", "hospital.add", "h-1", { name: "Test" });

  assert.equal(getAdminAuditLog().length, 1);
  assert.equal(getAdminAuditLog()[0].action, "hospital.add");

  await new Promise((resolve) => setTimeout(resolve, 0));
  const stored = await listAdminAudit(10);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].actor, "admin@example.com");
  assert.equal(stored[0].action, "hospital.add");
  assert.equal(stored[0].target, "h-1");
});