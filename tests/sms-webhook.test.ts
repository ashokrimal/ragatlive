import assert from "node:assert/strict";
import test from "node:test";

import { claimDonorAlerts, createRequest, registerDonor } from "../src/server/db";
import { POST } from "../src/app/api/webhooks/sms/route";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("sms webhook records a donor offer and returns a relay code", async () => {
  clearMemoryStore();
  delete process.env.TWILIO_AUTH_TOKEN;

  process.env.TWILIO_ACCOUNT_SID = "AC_test";
  process.env.TWILIO_AUTH_TOKEN = "token_test";
  process.env.TWILIO_FROM_NUMBER = "+15550001111";
  const savedFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ sid: "SM_test" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    })) as typeof fetch;

  try {
    await registerDonor({
      name: "SMS Donor",
      bloodGroup: "O+",
      phone: "9800000921",
      city: "Kathmandu",
      district: "Kathmandu",
      smsOptIn: true,
    });

    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Some Hospital",
      city: "Kathmandu",
      district: "Kathmandu",
      contactPhone: "9800000999",
    });

    await claimDonorAlerts(request.id, [{ phone: "9800000921", channel: "SMS" }]);
    delete process.env.TWILIO_AUTH_TOKEN;

    const response = await POST(
      new Request("http://localhost:3000/api/webhooks/sms", {
        method: "POST",
        body: new URLSearchParams({ From: "9800000921", Body: "YES" }),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      }),
    );
    const text = await response.text();
    assert.equal(response.status, 200);
    assert.match(text, /relay code/);
  } finally {
    globalThis.fetch = savedFetch;
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_FROM_NUMBER;
  }
});

test("sms webhook rejects a bad twilio signature", async () => {
  process.env.TWILIO_AUTH_TOKEN = "secret";
  try {
    const response = await POST(
      new Request("http://localhost:3000/api/webhooks/sms", {
        method: "POST",
        body: new URLSearchParams({ From: "9800000921", Body: "YES" }),
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "x-twilio-signature": "bad",
        },
      }),
    );
    assert.equal(response.status, 403);
  } finally {
    delete process.env.TWILIO_AUTH_TOKEN;
  }
});