import assert from "node:assert/strict";
import test from "node:test";
import {
  lookupPhoneIntelligence,
  validatePhone,
  PHONE_INTELLIGENCE_API_KEY_VAR,
} from "../src/server/phone-intelligence/client";

function withEnv(key: string, value: string | undefined, fn: () => Promise<void> | void) {
  const saved = process.env[key];
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
  const restore = () => {
    if (saved === undefined) delete process.env[key];
    else process.env[key] = saved;
  };
  try {
    return fn();
  } finally {
    restore();
  }
}

test("validatePhone accepts E.164 and normalizes", () => {
  assert.equal(validatePhone("+14152007986"), "+14152007986");
  assert.equal(validatePhone("14152007986"), "+14152007986");
  assert.equal(validatePhone(" +1 (415) 200-7986 "), "+14152007986");
  assert.equal(validatePhone("not-a-phone"), null);
  assert.equal(validatePhone(""), null);
  assert.equal(validatePhone(123), null);
});

test("lookupPhoneIntelligence returns not-configured when key missing", async () => {
  await withEnv(PHONE_INTELLIGENCE_API_KEY_VAR, undefined, async () => {
    const res = await lookupPhoneIntelligence("+14152007986");
    assert.equal(res.ok, false);
    if (!res.ok) assert.match(res.error, /not configured/i);
  });
});

test("lookupPhoneIntelligence returns typed data on success", async () => {
  const savedFetch = globalThis.fetch;
  process.env[PHONE_INTELLIGENCE_API_KEY_VAR] = "test_key";
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        phone_number: "14152007986",
        phone_format: { international: "+14152007986", national: "(415) 200-7986" },
        phone_carrier: { name: "T-Mobile", line_type: "mobile", mcc: 310, mnc: 160 },
        phone_validation: { is_valid: true, is_voip: false },
        phone_risk: { risk_level: "low", is_disposable: false },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as typeof fetch;
  try {
    const res = await lookupPhoneIntelligence("+14152007986");
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.data.phone_number, "14152007986");
      assert.equal(res.data.phone_carrier?.name, "T-Mobile");
      assert.equal(res.data.phone_validation?.is_valid, true);
      assert.equal(res.data.phone_risk?.risk_level, "low");
    }
  } finally {
    globalThis.fetch = savedFetch;
    delete process.env[PHONE_INTELLIGENCE_API_KEY_VAR];
  }
});

test("lookupPhoneIntelligence handles 401 and 429", async () => {
  const savedFetch = globalThis.fetch;
  process.env[PHONE_INTELLIGENCE_API_KEY_VAR] = "test_key";
  try {
    globalThis.fetch = (async () =>
      new Response("unauthorized", { status: 401 })) as typeof fetch;
    let res = await lookupPhoneIntelligence("+14152007986");
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 401);
      assert.match(res.error, /authentication/i);
    }

    globalThis.fetch = (async () =>
      new Response("too many", { status: 429 })) as typeof fetch;
    res = await lookupPhoneIntelligence("+14152007986");
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 429);
      assert.match(res.error, /rate limit/i);
    }
  } finally {
    globalThis.fetch = savedFetch;
    delete process.env[PHONE_INTELLIGENCE_API_KEY_VAR];
  }
});

test("lookupPhoneIntelligence rejects invalid input without network", async () => {
  const savedFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = (async () => {
    called = true;
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  process.env[PHONE_INTELLIGENCE_API_KEY_VAR] = "test_key";
  try {
    const res = await lookupPhoneIntelligence("not-a-phone");
    assert.equal(res.ok, false);
    assert.equal(called, false);
    if (!res.ok) assert.match(res.error, /invalid phone/i);
  } finally {
    globalThis.fetch = savedFetch;
    delete process.env[PHONE_INTELLIGENCE_API_KEY_VAR];
  }
});

test("lookupPhoneIntelligence handles upstream 500", async () => {
  const savedFetch = globalThis.fetch;
  process.env[PHONE_INTELLIGENCE_API_KEY_VAR] = "test_key";
  globalThis.fetch = (async () =>
    new Response("boom", { status: 500 })) as typeof fetch;
  try {
    const res = await lookupPhoneIntelligence("+14152007986");
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.status, 500);
  } finally {
    globalThis.fetch = savedFetch;
    delete process.env[PHONE_INTELLIGENCE_API_KEY_VAR];
  }
});
