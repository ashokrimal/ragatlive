import assert from "node:assert/strict";
import test from "node:test";

import { dispatchDonorAlerts, retryFailedDonorAlerts } from "@/server/alerts";
import { createRequest, registerDonor } from "../src/server/db";
import type { BloodRequest } from "../src/shared/types";

interface MemoryStore {
  donorAlerts: Array<{ phone: string; channel: string; status: string }>;
}

function memoryStore(): MemoryStore {
  return (globalThis as unknown as { __ragatLiveMemoryDb: MemoryStore })
    .__ragatLiveMemoryDb;
}

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function mockFetch(status: number) {
  const calls: Array<{ url: string }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: unknown) => {
    calls.push({ url: String(url) });
    return new Response(
      status >= 200 && status < 300
        ? JSON.stringify({ messages: [{ id: "wamid.test" }] })
        : "bad",
      { status },
    );
  }) as typeof fetch;
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

function withEnv(vars: Record<string, string | undefined>) {
  const saved = { ...process.env };
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return () => {
    process.env = saved;
  };
}

async function createTestRequest() {
  return createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "CRITICAL",
    hospitalName: "Test Hospital",
    city: "Butwal",
    district: "Rupandehi",
    contactPhone: "+97798000000999",
    requesterWaId: "+97798000000999",
    source: "WEB",
  });
}

test("dispatch falls back to SMS when WhatsApp fails after retries", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: "blood_request",
    WHATSAPP_ACCESS_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "123",
    TELEGRAM_BOT_TOKEN: undefined,
    SMS_PROVIDER: undefined,
  });
  const mocked = mockFetch(400);

  try {
    await registerDonor({
      name: "Phone Donor",
      bloodGroup: "O+",
      phone: "+97798000000111",
      city: "Butwal",
      district: "Rupandehi",
    });

    const request = await createTestRequest();
    const result = await dispatchDonorAlerts(request, "https://ragat.live");

    assert.equal(result.sent, 0);
    assert.equal(result.failed, 0);
    assert.equal(result.smsFallbackSent, 1);

    const alert = memoryStore().donorAlerts[0];
    assert.equal(alert.status, "SENT");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("dispatch records a failure when both WhatsApp and SMS fail", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: "blood_request",
    WHATSAPP_ACCESS_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "123",
    TELEGRAM_BOT_TOKEN: undefined,
    SMS_PROVIDER: "twilio",
  });
  const mocked = mockFetch(400);

  try {
    await registerDonor({
      name: "Phone Donor",
      bloodGroup: "O+",
      phone: "+97798000000222",
      city: "Butwal",
      district: "Rupandehi",
    });

    const request = await createTestRequest();
    const result = await dispatchDonorAlerts(request, "https://ragat.live");

    assert.equal(result.sent, 0);
    assert.equal(result.failed, 1);
    assert.equal(result.smsFallbackSent, 0);

    const alert = memoryStore().donorAlerts[0];
    assert.equal(alert.status, "FAILED");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("retry delivers a previously failed alert via SMS fallback", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: "blood_request",
    WHATSAPP_ACCESS_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "123",
    TELEGRAM_BOT_TOKEN: undefined,
    SMS_PROVIDER: "twilio",
  });
  const mocked = mockFetch(400);

  try {
    await registerDonor({
      name: "Phone Donor",
      bloodGroup: "O+",
      phone: "+97798000000333",
      city: "Butwal",
      district: "Rupandehi",
    });

    const request = await createTestRequest();
    await dispatchDonorAlerts(request, "https://ragat.live");

    // Make SMS succeed on retry.
    delete process.env.SMS_PROVIDER;
    const retryResult = await retryFailedDonorAlerts();

    assert.equal(retryResult.attempted, 1);
    assert.equal(retryResult.sent, 1);
    assert.equal(retryResult.failed, 0);

    const alert = memoryStore().donorAlerts[0];
    assert.equal(alert.status, "SENT");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("retry reports failure when WhatsApp and SMS both fail", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: "blood_request",
    WHATSAPP_ACCESS_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "123",
    TELEGRAM_BOT_TOKEN: undefined,
    SMS_PROVIDER: "twilio",
  });
  const mocked = mockFetch(400);

  try {
    await registerDonor({
      name: "Phone Donor",
      bloodGroup: "O+",
      phone: "+97798000000444",
      city: "Butwal",
      district: "Rupandehi",
    });

    const request = await createTestRequest();
    await dispatchDonorAlerts(request, "https://ragat.live");
    const retryResult = await retryFailedDonorAlerts();

    assert.equal(retryResult.attempted, 1);
    assert.equal(retryResult.sent, 0);
    assert.equal(retryResult.failed, 1);

    const alert = memoryStore().donorAlerts[0];
    assert.equal(alert.status, "FAILED");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});
