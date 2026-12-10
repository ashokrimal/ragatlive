import assert from "node:assert/strict";
import test from "node:test";
import { POST } from "../src/app/api/verify/phone/route";
import { resetRateLimitClient } from "../src/server/rate-limit";

test("verify/phone rejects a disposable number before issuing an OTP", async () => {
  const savedEnv = { ...process.env };
  const savedFetch = globalThis.fetch;
  process.env.ABSTRACT_PHONE_INTELLIGENCE_API_KEY = "test_key";
  resetRateLimitClient();
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        phone_number: "14152007986",
        phone_validation: { is_valid: true, is_voip: false },
        phone_risk: { risk_level: "high", is_disposable: true, is_abuse_detected: false },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as typeof fetch;
  try {
    const req = new Request("http://localhost/api/verify/phone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: "9801234567" }),
    });
    const res = await POST(req);
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error?: string };
    assert.match(body.error ?? "", /disposable/i);
  } finally {
    process.env = savedEnv;
    globalThis.fetch = savedFetch;
    resetRateLimitClient();
  }
});

test("verify/phone rejects a VoIP number before issuing an OTP", async () => {
  const savedEnv = { ...process.env };
  const savedFetch = globalThis.fetch;
  process.env.ABSTRACT_PHONE_INTELLIGENCE_API_KEY = "test_key";
  resetRateLimitClient();
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        phone_number: "14152007986",
        phone_validation: { is_valid: true, is_voip: true },
        phone_risk: { risk_level: "low", is_disposable: false, is_abuse_detected: false },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as typeof fetch;
  try {
    const req = new Request("http://localhost/api/verify/phone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: "9801234567" }),
    });
    const res = await POST(req);
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error?: string };
    assert.match(body.error ?? "", /voip/i);
  } finally {
    process.env = savedEnv;
    globalThis.fetch = savedFetch;
    resetRateLimitClient();
  }
});

test("verify/phone issues an OTP for a clean number", async () => {
  const savedEnv = { ...process.env };
  const savedFetch = globalThis.fetch;
  process.env.ABSTRACT_PHONE_INTELLIGENCE_API_KEY = "test_key";
  process.env.SMS_PROVIDER = "twilio";
  process.env.TWILIO_ACCOUNT_SID = "AC_test";
  process.env.TWILIO_AUTH_TOKEN = "token_test";
  process.env.TWILIO_FROM_NUMBER = "+15550001111";
  resetRateLimitClient();
  // clear memory store
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb = undefined;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        phone_number: "14152007986",
        phone_validation: { is_valid: true, is_voip: false },
        phone_risk: { risk_level: "low", is_disposable: false, is_abuse_detected: false },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as typeof fetch;
  try {
    const req = new Request("http://localhost/api/verify/phone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: "9801234567" }),
    });
    const res = await POST(req);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok?: boolean };
    assert.equal(body.ok, true);
  } finally {
    process.env = savedEnv;
    globalThis.fetch = savedFetch;
    resetRateLimitClient();
  }
});
