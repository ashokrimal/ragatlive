import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";
import { GET as healthCheck } from "../src/app/api/health/route";
import { POST } from "../src/app/api/webhooks/whatsapp/route";
import { resetRateLimitClient } from "@/server/rate-limit";

const url = process.env.TEST_DATABASE_URL?.trim();

/**
 * The webhook is the one endpoint an outsider can POST to, and Meta retries
 * until it gets a 200. Both rules live in the route plus SQL, so this file
 * drives the real handler against a real PostgreSQL: an unsigned POST must be
 * refused, and a redelivery of the same message id must be handled once. It is
 * skipped unless TEST_DATABASE_URL is set; CI provides a postgres service.
 */
const skip = url ? false : "TEST_DATABASE_URL is not set";

const SECRET = "test-app-secret";
const FROM = "9779800000001";
const WA_ID = "+9779800000001";
const PHONE = WA_ID;

let db: typeof import("../src/server/db");
let admin: Pool;

function payload(messageId: string | undefined, text = "HELP") {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                {
                  id: messageId,
                  from: FROM,
                  type: "text",
                  text: { body: text },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

async function post(
  body: unknown,
  options: { secret?: string; header?: string | null } = {},
) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  // `header: null` omits it entirely; anything else is sent verbatim.
  if (options.header !== null) {
    headers["x-hub-signature-256"] =
      options.header ??
      `sha256=${createHmac("sha256", options.secret ?? SECRET)
        .update(raw, "utf8")
        .digest("hex")}`;
  }

  const response = await POST(
    new Request("https://ragatlive.example/api/webhooks/whatsapp", {
      method: "POST",
      headers,
      body: raw,
    }),
  );
  return { status: response.status, body: await response.json() };
}

/** Inbound messages the bot actually logged, i.e. messages it handled. */
async function handledCount(): Promise<number> {
  const { rows } = await admin.query<{ count: string }>(
    `SELECT count(*)::text AS count
       FROM message_logs
      WHERE wa_id = $1 AND direction = 'IN'`,
    [WA_ID],
  );
  return Number(rows[0]?.count ?? 0);
}

/** A delivery receipt for a message we sent, as Meta posts it. */
function statusPayload(
  messageId: string,
  status: string,
  timestamp: string,
  errors?: Array<{ code?: number; title?: string; message?: string }>,
) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            value: {
              statuses: [
                {
                  id: messageId,
                  status,
                  timestamp,
                  recipient_id: FROM,
                  ...(errors ? { errors } : {}),
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

/** A donor alert that Meta accepted, carrying the id callbacks refer to. */
async function seedAlert(messageId: string) {
  const requestId = randomUUID();
  const claimed = await db.claimDonorAlerts(requestId, [
    { phone: PHONE, channel: "WHATSAPP" },
  ]);
  assert.equal(claimed.length, 1);
  await db.markDonorAlert(requestId, PHONE, true, undefined, messageId);
}

async function alertRow(messageId: string) {
  const { rows } = await admin.query<{
    delivery_status: string | null;
    delivery_error: string | null;
    delivery_updated_at: Date | null;
  }>(
    `SELECT delivery_status, delivery_error, delivery_updated_at
       FROM donor_alerts WHERE message_id = $1`,
    [messageId],
  );
  return rows[0] ?? null;
}

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL_POOLED = url;
  process.env.DATABASE_URL = url;
  process.env.WHATSAPP_APP_SECRET = SECRET;
  // Keep the bot from trying to reach Meta during tests.
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;

  db = await import("../src/server/db");
  admin = new Pool({ connectionString: url, max: 1, ssl: false });
  // First read creates the schema; truncating before that would fail.
  await db.pingDatabase();
});

beforeEach(async () => {
  if (skip) return;
  await admin.query(
    `TRUNCATE donor_offers, blood_requests, donors, whatsapp_sessions, message_logs,
              donor_alerts, abuse_reports, webhook_deliveries`,
  );
  resetRateLimitClient();
  process.env.WHATSAPP_APP_SECRET = SECRET;
});

after(async () => {
  if (skip) return;
  await admin.end();
});

test("an unconfigured app secret fails closed", { skip }, async () => {
  delete process.env.WHATSAPP_APP_SECRET;

  const { status } = await post(payload("wamid.unconfigured"));

  assert.equal(status, 503);
  assert.equal(await handledCount(), 0);
});

test("an unsigned or forged POST is refused and changes nothing", { skip }, async () => {
  const unsigned = await post(payload("wamid.unsigned"), { header: null });
  assert.equal(unsigned.status, 401);

  const forged = await post(payload("wamid.forged"), { secret: "wrong-secret" });
  assert.equal(forged.status, 401);

  // A signed body with one character changed is still refused.
  const signed = JSON.stringify(payload("wamid.tampered"));
  const signature = `sha256=${createHmac("sha256", SECRET)
    .update(signed, "utf8")
    .digest("hex")}`;
  const tampered = await post(signed.replace("HELP", "DONE"), {
    header: signature,
  });
  assert.equal(tampered.status, 401);

  assert.equal(await handledCount(), 0);
});

test("a signed delivery is handled and a replay of it is a no-op", { skip }, async () => {
  const body = payload("wamid.replay");

  const first = await post(body);
  assert.equal(first.status, 200);
  assert.equal(await handledCount(), 1);

  // Meta retries the identical delivery when it is slow to see the 200.
  const second = await post(body);
  assert.equal(second.status, 200);
  assert.equal(await handledCount(), 1);
});

test("a replay with a different payload but the same id is still a no-op", { skip }, async () => {
  assert.equal((await post(payload("wamid.same-id", "HELP"))).status, 200);
  assert.equal((await post(payload("wamid.same-id", "DONE"))).status, 200);

  assert.equal(await handledCount(), 1);
});

test("different message ids are each handled once", { skip }, async () => {
  assert.equal((await post(payload("wamid.one"))).status, 200);
  assert.equal((await post(payload("wamid.two"))).status, 200);
  assert.equal((await post(payload("wamid.two"))).status, 200);

  assert.equal(await handledCount(), 2);
});

test("a signed but malformed body is a 400, not a crash", { skip }, async () => {
  const { status } = await post("{not json");
  assert.equal(status, 400);
  assert.equal(await handledCount(), 0);
});

test("a delivered status is recorded against the alert", { skip }, async () => {
  await seedAlert("wamid.status.delivered");

  const { status } = await post(
    statusPayload("wamid.status.delivered", "delivered", "1796625000"),
  );
  assert.equal(status, 200);

  const row = await alertRow("wamid.status.delivered");
  assert.ok(row);
  assert.equal(row.delivery_status, "delivered");
  assert.equal(
    row.delivery_updated_at?.toISOString(),
    new Date(1796625000 * 1000).toISOString(),
  );

  const summary = await db.getAlertDeliverySummary();
  assert.equal(summary.delivered, 1);
  assert.equal(summary.pending, 0);
  assert.equal(summary.failed, 0);
});

test("replaying a status callback changes nothing", { skip }, async () => {
  await seedAlert("wamid.status.replay");
  const body = statusPayload("wamid.status.replay", "delivered", "1796625000");

  assert.equal((await post(body)).status, 200);
  const first = await alertRow("wamid.status.replay");
  assert.equal((await post(body)).status, 200);
  const second = await alertRow("wamid.status.replay");

  assert.equal(second?.delivery_status, "delivered");
  assert.equal(
    second?.delivery_updated_at?.toISOString(),
    first?.delivery_updated_at?.toISOString(),
  );
  const summary = await db.getAlertDeliverySummary();
  assert.equal(summary.delivered, 1);
  assert.equal(summary.tracked, 1);
});

test("an older status never overwrites a newer one", { skip }, async () => {
  await seedAlert("wamid.status.order");

  await post(statusPayload("wamid.status.order", "delivered", "1796625900"));
  // A retried `sent` from earlier in the same conversation arrives late.
  await post(statusPayload("wamid.status.order", "sent", "1796625000"));

  const row = await alertRow("wamid.status.order");
  assert.equal(row?.delivery_status, "delivered");
});

test("a failed status records Meta's code for an operator, not the number", { skip }, async () => {
  await seedAlert("wamid.status.failed");

  const { status } = await post(
    statusPayload("wamid.status.failed", "failed", "1796625000", [
      {
        code: 131026,
        title: "Message undeliverable",
        // Meta can put the recipient in here; it must not reach the database.
        message: `${PHONE} is not a valid WhatsApp user`,
      },
    ]),
  );
  assert.equal(status, 200);

  const row = await alertRow("wamid.status.failed");
  assert.equal(row?.delivery_status, "failed");
  assert.equal(row?.delivery_error, "131026 Message undeliverable");
  assert.ok(!String(row?.delivery_error).includes("9779800000001"));

  const summary = await db.getAlertDeliverySummary();
  assert.equal(summary.failed, 1);
  assert.equal(summary.lastFailure?.error, "131026 Message undeliverable");
  assert.ok(summary.lastFailure?.at);

  // The operator sees the failure on the health check, with no phone number.
  const health = await healthCheck();
  assert.equal(health.status, 200);
  const body = (await health.json()) as {
    checks: { donorAlerts: { delivery?: { failed: number } } };
  };
  assert.equal(body.checks.donorAlerts.delivery?.failed, 1);
  assert.ok(!JSON.stringify(body).includes("9779800000001"));
});

test("a status for an unknown message id is ignored", { skip }, async () => {
  const { status } = await post(
    statusPayload("wamid.status.unknown", "delivered", "1796625000"),
  );
  assert.equal(status, 200);

  const { rows } = await admin.query<{ count: string }>(
    "SELECT count(*)::text AS count FROM donor_alerts",
  );
  assert.equal(Number(rows[0]?.count), 0);
  assert.equal((await db.getAlertDeliverySummary()).tracked, 0);
});

test("sends an interactive button message when the API accepts it", { skip }, async () => {
  process.env.WHATSAPP_ACCESS_TOKEN = "test-token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
  const calls: Array<Record<string, unknown>> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    calls.push(JSON.parse(String(init?.body)));
    return new Response("{}", { status: 200 });
  };
  try {
    const { status } = await post(
      payload("wamid.buttons.ok", "O+ ragat chahiyo Lumbini Provincial Hospital Butwal urgent 9779800000001"),
    );
    assert.equal(status, 200);
    assert.ok(
      calls.some(
        (call) =>
          call.type === "interactive" &&
          (call.interactive as { type?: string } | undefined)?.type === "button",
      ),
      "expected an interactive button send",
    );
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  }
});

test("falls back to text when the API rejects interactive messages", { skip }, async () => {
  process.env.WHATSAPP_ACCESS_TOKEN = "test-token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
  const calls: Array<Record<string, unknown>> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    calls.push(JSON.parse(String(init?.body)));
    return new Response("bad", { status: 400 });
  };
  try {
    const { status } = await post(
      payload("wamid.buttons.fallback", "O+ ragat chahiyo Lumbini Provincial Hospital Butwal urgent 9779800000001"),
    );
    assert.equal(status, 200);
    assert.ok(
      calls.some((call) => call.type === "interactive"),
      "the interactive message is still attempted",
    );
    assert.ok(
      calls.some((call) => call.type === "text"),
      "expected a text fallback send",
    );
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  }
});