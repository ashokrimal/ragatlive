import assert from "node:assert/strict";
import test from "node:test";

import { sendFailedAlertNotification, sendDailySummary } from "../src/server/monitoring";
import { GET as monitoringRoute } from "../src/app/api/cron/monitoring/route";
import { listLatestCronRuns } from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  (globalThis as unknown as { __ragatLiveLastFailedAlertNotificationAt?: unknown }).__ragatLiveLastFailedAlertNotificationAt =
    undefined;
  (globalThis as unknown as { __ragatLiveLastDailySummaryAt?: unknown }).__ragatLiveLastDailySummaryAt =
    undefined;
}

test("failed-alert notification includes only request codes and error types", async () => {
  clearMemoryStore();
  const originalFetch = global.fetch;
  const bodies: string[] = [];
  process.env.COORDINATOR_WEBHOOK_URL = "https://example.test/webhook";
  global.fetch = (async (_url, init) => {
    bodies.push(String(init?.body ?? ""));
    return new Response(null, { status: 204 });
  }) as typeof fetch;

  try {
    const sent = await sendFailedAlertNotification({
      requestsCreated: 1,
      requestsActive: 1,
      alertsSent: 0,
      alertsFailed: 1,
      offers: 0,
      fulfilled: 0,
      failedAlerts: [
        {
          shortCode: "RL-123",
          channel: "WHATSAPP",
          error: "rejected",
        },
      ],
    });

    assert.equal(sent, true);
    assert.equal(bodies.length, 1);
    assert.match(bodies[0], /RL-123/);
    assert.match(bodies[0], /WHATSAPP/);
    assert.doesNotMatch(bodies[0], /phone/i);
    assert.doesNotMatch(bodies[0], /name/i);
  } finally {
    global.fetch = originalFetch;
    delete process.env.COORDINATOR_WEBHOOK_URL;
    clearMemoryStore();
  }
});

test("failed-alert notification is guarded for one hour", async () => {
  clearMemoryStore();
  const originalFetch = global.fetch;
  let calls = 0;
  process.env.COORDINATOR_WEBHOOK_URL = "https://example.test/webhook";
  global.fetch = (async () => {
    calls += 1;
    return new Response(null, { status: 204 });
  }) as typeof fetch;

  const summary = {
    requestsCreated: 0,
    requestsActive: 0,
    alertsSent: 0,
    alertsFailed: 1,
    offers: 0,
    fulfilled: 0,
    failedAlerts: [
      { shortCode: "RL-1", channel: "WHATSAPP", error: "rejected" },
    ],
  };

  try {
    assert.equal(await sendFailedAlertNotification(summary), true);
    assert.equal(await sendFailedAlertNotification(summary), false);
    assert.equal(calls, 1);
  } finally {
    global.fetch = originalFetch;
    delete process.env.COORDINATOR_WEBHOOK_URL;
    clearMemoryStore();
  }
});

test("daily summary is sent once per day", async () => {
  clearMemoryStore();
  const originalFetch = global.fetch;
  let calls = 0;
  process.env.COORDINATOR_WEBHOOK_URL = "https://example.test/webhook";
  global.fetch = (async () => {
    calls += 1;
    return new Response(null, { status: 204 });
  }) as typeof fetch;

  const summary = {
    requestsCreated: 2,
    requestsActive: 1,
    alertsSent: 3,
    alertsFailed: 0,
    offers: 1,
    fulfilled: 1,
    failedAlerts: [],
  };

  try {
    assert.equal(await sendDailySummary(summary), true);
    assert.equal(await sendDailySummary(summary), false);
    assert.equal(calls, 1);
  } finally {
    global.fetch = originalFetch;
    delete process.env.COORDINATOR_WEBHOOK_URL;
    clearMemoryStore();
  }
});
test("monitoring route records its run", async () => {
  clearMemoryStore();
  const originalFetch = global.fetch;
  process.env.CRON_SECRET = "test-secret";
  process.env.COORDINATOR_WEBHOOK_URL = "https://example.test/webhook";
  global.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;

  try {
    const request = new Request("http://localhost/api/cron/monitoring", {
      headers: { authorization: "Bearer test-secret" },
    });
    const response = await monitoringRoute(request);
    assert.equal(response.status, 200);

    const runs = await listLatestCronRuns();
    const monitoring = runs.find((run) => run.job === "monitoring");
    assert.ok(monitoring, "monitoring run should be recorded");
    assert.equal(monitoring?.status, "SUCCESS");
  } finally {
    global.fetch = originalFetch;
    delete process.env.CRON_SECRET;
    delete process.env.COORDINATOR_WEBHOOK_URL;
    clearMemoryStore();
  }
});
