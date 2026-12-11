import assert from "node:assert/strict";
import test from "node:test";

import { sendSms } from "../src/server/sms";

test("twilio provider posts the message and never logs the code on failure", async () => {
  const savedEnv = { ...process.env };
  const savedFetch = globalThis.fetch;
  let seenUrl = "";
  let seenInit: RequestInit | undefined;

  process.env.SMS_PROVIDER = "twilio";
  process.env.TWILIO_ACCOUNT_SID = "AC_test";
  process.env.TWILIO_AUTH_TOKEN = "token_test";
  process.env.TWILIO_FROM_NUMBER = "+15550001111";

  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    seenUrl = String(url);
    seenInit = init;
    return new Response(JSON.stringify({ sid: "SM_test" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const result = await sendSms("+9779800000123", "Your code is 123456");
    assert.equal(result.ok, true);
    assert.match(seenUrl, /api\.twilio\.com\/2010-04-01\/Accounts\/AC_test\/Messages\.json/);
    assert.equal(
      (seenInit?.headers as Record<string, string>).Authorization,
      `Basic ${Buffer.from("AC_test:token_test").toString("base64")}`,
    );
    const body = new URLSearchParams(String(seenInit?.body));
    assert.equal(body.get("To"), "+9779800000123");
    assert.equal(body.get("From"), "+15550001111");
    assert.match(body.get("Body") ?? "", /123456/);

    globalThis.fetch = (async () =>
      new Response("bad request", { status: 400 })) as typeof fetch;
    const failed = await sendSms("+9779800000123", "Your code is 654321");
    assert.equal(failed.ok, false);
    assert.equal(failed.error?.includes("654321"), false);
  } finally {
    process.env = savedEnv;
    globalThis.fetch = savedFetch;
  }
});

test("unconfigured SMS fails instead of reporting success", async () => {
  const savedEnv = { ...process.env };
  delete process.env.SMS_PROVIDER;
  delete process.env.TWILIO_ACCOUNT_SID;
  delete process.env.TWILIO_AUTH_TOKEN;
  delete process.env.TWILIO_FROM_NUMBER;
  try {
    const result = await sendSms("+9779800000123", "code");
    assert.equal(result.ok, false);
    assert.match(result.error ?? "", /not configured/i);
  } finally {
    process.env = savedEnv;
  }
});

test("twilio without keys fails with a setup message", async () => {
  const savedEnv = { ...process.env };
  process.env.SMS_PROVIDER = "twilio";
  delete process.env.TWILIO_ACCOUNT_SID;
  delete process.env.TWILIO_AUTH_TOKEN;
  delete process.env.TWILIO_FROM_NUMBER;
  try {
    const result = await sendSms("+9779800000123", "code");
    assert.equal(result.ok, false);
    assert.match(result.error ?? "", /TWILIO_ACCOUNT_SID/);
  } finally {
    process.env = savedEnv;
  }
});
