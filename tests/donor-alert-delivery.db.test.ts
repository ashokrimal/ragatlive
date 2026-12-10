import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";

const url = process.env.TEST_DATABASE_URL?.trim();
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db: typeof import("../src/server/db");
let admin: Pool;

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL_POOLED = url;
  process.env.DATABASE_URL = url;
  db = await import("../src/server/db");
  admin = new Pool({ connectionString: url, max: 1, ssl: false });
  await db.pingDatabase();
});

beforeEach(async () => {
  if (skip) return;
  await admin.query("TRUNCATE donor_alerts");
});

after(async () => {
  if (admin) await admin.end();
});

test("markDonorAlert records Telegram failures as failed delivery", { skip }, async () => {
  const requestId = randomUUID();
  const phone = "+9779800000001";
  const claimed = await db.claimDonorAlerts(requestId, [{ phone, channel: "TELEGRAM" }]);
  assert.equal(claimed.length, 1);
  await db.markDonorAlert(requestId, phone, false, "Telegram rejected", null, "TELEGRAM");

  const summary = await db.getAlertDeliverySummary();
  assert.equal(summary.failed, 1);
  assert.equal(summary.pending, 0);

  const { rows } = await admin.query<{ delivery_status: string | null; retry_count: number }>(
    "SELECT delivery_status, retry_count FROM donor_alerts WHERE request_id = $1",
    [requestId],
  );
  assert.equal(rows[0]?.delivery_status, "failed");
  assert.equal(rows[0]?.retry_count, 0);
});

test("markDonorAlert with retry increments retry_count", { skip }, async () => {
  const requestId = randomUUID();
  const phone = "+9779800000002";
  await db.claimDonorAlerts(requestId, [{ phone, channel: "WHATSAPP" }]);
  await db.markDonorAlert(requestId, phone, false, "first failure", null, "WHATSAPP", true);

  const { rows } = await admin.query<{ retry_count: number; last_retry_error: string | null }>(
    "SELECT retry_count, last_retry_error FROM donor_alerts WHERE request_id = $1",
    [requestId],
  );
  assert.equal(rows[0]?.retry_count, 1);
  assert.equal(rows[0]?.last_retry_error, "first failure");
});

test("recordWhatsAppDelivery updates a delivered alert", { skip }, async () => {
  const requestId = randomUUID();
  const phone = "+9779800000003";
  const messageId = `wamid.${randomUUID()}`;
  await db.claimDonorAlerts(requestId, [{ phone, channel: "WHATSAPP" }]);
  await db.markDonorAlert(requestId, phone, true, undefined, messageId, "WHATSAPP");

  const ok = await db.recordWhatsAppDelivery({
    messageId,
    status: "delivered",
    error: null,
    occurredAt: new Date().toISOString(),
  });
  assert.equal(ok, true);

  const { rows } = await admin.query<{ delivery_status: string | null }>(
    "SELECT delivery_status FROM donor_alerts WHERE message_id = $1",
    [messageId],
  );
  assert.equal(rows[0]?.delivery_status, "delivered");

  const summary = await db.getAlertDeliverySummary();
  assert.equal(summary.delivered, 1);
});