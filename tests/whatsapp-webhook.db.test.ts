import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";
import { POST } from "../src/app/api/webhooks/whatsapp/route";
import { resetRateLimitClient } from "../src/lib/rate-limit";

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

let db: typeof import("../src/lib/db");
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

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL_POOLED = url;
  process.env.DATABASE_URL = url;
  process.env.WHATSAPP_APP_SECRET = SECRET;
  // Keep the bot from trying to reach Meta during tests.
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;

  db = await import("../src/lib/db");
  admin = new Pool({ connectionString: url, max: 1, ssl: false });
  // First read creates the schema; truncating before that would fail.
  await db.pingDatabase();
});

beforeEach(async () => {
  if (skip) return;
  await admin.query(
    `TRUNCATE blood_requests, donors, whatsapp_sessions, message_logs,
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
