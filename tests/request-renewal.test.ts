import assert from "node:assert/strict";
import test from "node:test";

import {
  claimRenewalReminders,
  createRequest,
  getRequestByCode,
  markRenewalReminderSent,
  releaseRenewalReminder,
  renewRequestByToken,
} from "../src/server/db";
import { GET as renewReminders } from "../src/app/api/cron/renew-reminders/route";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

async function seedRequest() {
  return createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Lumbini Provincial Hospital",
    city: "Butwal",
    district: "Rupandehi",
    contactPhone: "+9779800000099",
    requesterWaId: "+9779800000099",
    source: "WEB",
  });
}

test("a claim does not mark the reminder sent", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const nearlyDue = Date.now() + 23 * 3600_000;

  const first = await claimRenewalReminders(50, nearlyDue);
  assert.equal(first.length, 1);
  assert.equal(first[0].shortCode, request.shortCode);
  assert.ok(first[0].token.length >= 32);

  const afterClaim = await getRequestByCode(request.shortCode);
  assert.equal(afterClaim?.renewalReminderSentAt ?? null, null);

  const second = await claimRenewalReminders(50, nearlyDue);
  assert.equal(second.length, 0, "a live claim must not be claimed again");

  assert.equal(
    await markRenewalReminderSent(first[0].id, first[0].token),
    true,
  );
  const afterSend = await getRequestByCode(request.shortCode);
  assert.ok(afterSend?.renewalReminderSentAt);
});

test("the renew token extends the request once and cannot be replayed", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const reminders = await claimRenewalReminders(50, Date.now() + 23 * 3600_000);
  assert.equal(reminders.length, 1);
  await markRenewalReminderSent(reminders[0].id, reminders[0].token);

  const renewed = await renewRequestByToken(request.shortCode, reminders[0].token);
  assert.ok(renewed);
  assert.ok(
    Date.parse(renewed.expiresAt) > Date.parse(request.expiresAt),
    "the request must get more time",
  );

  const replay = await renewRequestByToken(request.shortCode, reminders[0].token);
  assert.equal(replay, null, "the same link must not work twice");
});

test("a failed send releases the claim and the next sweep retries", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const first = await claimRenewalReminders(50, Date.now() + 23 * 3600_000);
  assert.equal(first.length, 1);

  await releaseRenewalReminder(first[0].id, first[0].token);
  assert.equal(
    await renewRequestByToken(request.shortCode, first[0].token),
    null,
    "a released token must not work",
  );

  const second = await claimRenewalReminders(50, Date.now() + 23 * 3600_000);
  assert.equal(second.length, 1, "the request must be retryable");
  assert.notEqual(second[0].token, first[0].token);
});

test("a bad token does not renew a request", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  await claimRenewalReminders(50, Date.now() + 23 * 3600_000);

  assert.equal(await renewRequestByToken(request.shortCode, "not-the-token"), null);
});

test("the route marks sent only after WhatsApp accepts the template", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: { requests: Array<{ id: string; expiresAt: string }> };
    }
  ).__ragatLiveMemoryDb;
  const stored = store.requests.find((row) => row.id === request.id);
  assert.ok(stored);
  stored.expiresAt = new Date(Date.now() + 3600_000).toISOString();

  const saved = { ...process.env };
  process.env.CRON_SECRET = "test-cron-secret";
  process.env.WHATSAPP_ACCESS_TOKEN = "test-token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "123";
  process.env.WHATSAPP_RENEWAL_TEMPLATE = "renewal_request";
  process.env.WHATSAPP_RENEWAL_TEMPLATE_LANG = "en";
  delete process.env.TELEGRAM_BOT_TOKEN;

  const originalFetch = globalThis.fetch;
  let accepted = false;
  globalThis.fetch = (async () =>
    accepted
      ? new Response(JSON.stringify({ messages: [{ id: "wamid.test" }] }), {
          status: 200,
        })
      : new Response("rejected", { status: 500 })) as typeof fetch;

  try {
    const auth = {
      headers: { Authorization: "Bearer test-cron-secret" },
    };
    const failed = await renewReminders(
      new Request("https://ragat.live/api/cron/renew-reminders", auth),
    );
    assert.equal(failed.status, 200);
    const afterFailure = await getRequestByCode(request.shortCode);
    assert.equal(afterFailure?.renewalReminderSentAt ?? null, null);
    assert.equal(afterFailure?.renewTokenHash ?? null, null);

    accepted = true;
    const success = await renewReminders(
      new Request("https://ragat.live/api/cron/renew-reminders", auth),
    );
    assert.equal(success.status, 200);
    const afterSuccess = await getRequestByCode(request.shortCode);
    assert.ok(afterSuccess?.renewalReminderSentAt);
    assert.ok(afterSuccess?.renewTokenHash);
  } finally {
    globalThis.fetch = originalFetch;
    process.env = saved;
  }
});
