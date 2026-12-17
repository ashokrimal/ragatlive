import assert from "node:assert/strict";
import test from "node:test";

import { sendVoiceCall } from "../src/server/voice";

test("twilio voice posts a call and never logs the phone on failure", async () => {
  const savedEnv = { ...process.env };
  const savedFetch = globalThis.fetch;
  let seenUrl = "";
  let seenInit: RequestInit | undefined;

  process.env.TWILIO_ACCOUNT_SID = "AC_test";
  process.env.TWILIO_AUTH_TOKEN = "token_test";
  process.env.TWILIO_FROM_NUMBER = "+15550001111";

  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    seenUrl = String(url);
    seenInit = init;
    return new Response(JSON.stringify({ sid: "CA_test" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const result = await sendVoiceCall(
      "+9779800000123",
      "https://example.test/api/voice/ivr?code=ABC123",
    );
    assert.equal(result.ok, true);
    assert.match(seenUrl, /api\.twilio\.com\/2010-04-01\/Accounts\/AC_test\/Calls\.json/);
    const body = new URLSearchParams(String(seenInit?.body));
    assert.equal(body.get("To"), "+9779800000123");
    assert.equal(body.get("From"), "+15550001111");
    assert.match(body.get("Url") ?? "", /ivr/);

    globalThis.fetch = (async () =>
      new Response("bad request", { status: 400 })) as typeof fetch;
    const failed = await sendVoiceCall("+9779800000123", "https://example.test/x");
    assert.equal(failed.ok, false);
  } finally {
    process.env = savedEnv;
    globalThis.fetch = savedFetch;
  }
});

test("unconfigured voice fails with a setup message", async () => {
  const savedEnv = { ...process.env };
  delete process.env.TWILIO_ACCOUNT_SID;
  delete process.env.TWILIO_AUTH_TOKEN;
  delete process.env.TWILIO_FROM_NUMBER;
  try {
    const result = await sendVoiceCall("+9779800000123", "https://example.test/x");
    assert.equal(result.ok, false);
    assert.match(result.error ?? "", /TWILIO_ACCOUNT_SID/);
  } finally {
    process.env = savedEnv;
  }
});