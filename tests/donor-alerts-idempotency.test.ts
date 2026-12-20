import assert from "node:assert/strict";
import test from "node:test";

import { dispatchDonorAlerts } from "@/server/alerts";
import { createRequest, registerDonor } from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb = undefined;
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

test("a retried alert trigger with the same idempotency key sends nothing", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: "blood_request",
    WHATSAPP_ACCESS_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "123",
    TELEGRAM_BOT_TOKEN: undefined,
  });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ messages: [{ id: "wamid.test" }] }), {
      status: 200,
    })) as typeof fetch;

  try {
    await registerDonor({
      name: "Idempotency Donor",
      bloodGroup: "O+",
      phone: "+97798000000555",
      city: "Butwal",
      district: "Rupandehi",
    });

    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "CRITICAL",
      hospitalName: "Test Hospital",
      city: "Butwal",
      district: "Rupandehi",
      contactPhone: "+97798000000999",
    });

    const key = "alert-idempotency-key-1";
    const first = await dispatchDonorAlerts(request, "https://ragat.live", {
      idempotencyKey: key,
    });
    const second = await dispatchDonorAlerts(request, "https://ragat.live", {
      idempotencyKey: key,
    });

    assert.equal(first.sent, 1);
    assert.equal(second.sent, 0);
    assert.equal(second.idempotent, true);
    assert.equal(second.skipped, "duplicate");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});
