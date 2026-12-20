import assert from "node:assert/strict";
import test from "node:test";

import {
  clearAdminAuditLog,
  createMagicLinkToken,
  createSessionValue,
  getAdminAuditLog,
  isAdminAuthorized,
  isAdminEmail,
  recordAdminAction,
  verifyMagicLinkToken,
  verifySessionValue,
} from "../src/server/auth/admin";

test("admin auth helpers issue and verify sessions", () => {
  process.env.ADMIN_EMAILS = "admin@example.com";
  process.env.REPORTS_SECRET = "secret";

  try {
    assert.equal(isAdminEmail("Admin@Example.com"), true);
    const token = createMagicLinkToken("admin@example.com", "/admin/moderation");
    const verified = verifyMagicLinkToken(token);
    assert.equal(verified?.email, "admin@example.com");
    assert.equal(verified?.next, "/admin/moderation");

    const session = createSessionValue("admin@example.com");
    assert.equal(verifySessionValue(session), "admin@example.com");
    assert.equal(verifySessionValue("bad"), null);

    const request = new Request("https://example.test/admin", {
      headers: { cookie: `ragatlive_admin=${session}` },
    });
    assert.equal(isAdminAuthorized(request), true);
  } finally {
    delete process.env.ADMIN_EMAILS;
    delete process.env.REPORTS_SECRET;
  }
});

test("admin audit log records actions", async () => {
  clearAdminAuditLog();
  await recordAdminAction("admin@example.com", "request.cancel_for_abuse", "R123");
  const entries = getAdminAuditLog();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].action, "request.cancel_for_abuse");
  assert.equal(entries[0].target, "R123");
});