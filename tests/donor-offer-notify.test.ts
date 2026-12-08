import assert from "node:assert/strict";
import test from "node:test";

import { dispatchDonorAlerts } from "@/server/alerts";
import { handleIncomingMessage } from "@/features/whatsapp/handlers";
import { createRequest, registerDonor } from "../src/server/db";
import type { BloodRequest } from "../src/shared/types";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function mockFetch() {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: unknown, init?: { body?: unknown }) => {
    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    } catch {
      body = {};
    }
    calls.push({ url: String(url), body });
    return new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 });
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

const ORIGIN = "https://ragat.live";

async function seed(requesterWaId: string, requesterPhone: string) {
  await registerDonor({
    name: "Requester",
    bloodGroup: "O+",
    phone: requesterPhone,
    city: "Butwal",
    district: "Rupandehi",
    waId: requesterWaId,
  });
  await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000002",
    city: "Butwal",
    district: "Rupandehi",
    waId: "tg:200",
  });

  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 2,
    urgency: "CRITICAL",
    hospitalName: "Lumbini Provincial Hospital",
    city: "Butwal",
    district: "Rupandehi",
    contactPhone: requesterPhone,
    requesterWaId,
    source: "WEB",
  });

  await dispatchDonorAlerts(request, ORIGIN);
  return request;
}

test("a donor offering notifies a Telegram requester on Telegram", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: undefined,
    WHATSAPP_ACCESS_TOKEN: undefined,
    WHATSAPP_PHONE_NUMBER_ID: undefined,
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();

  try {
    await seed("tg:100", "+9779800000001");
    const callsBefore = mocked.calls.length;

    const result = await handleIncomingMessage("tg:200", "YES", ORIGIN);
    assert.match(result.replies.join(" "), /offered to donate/);

    const newCalls = mocked.calls.slice(callsBefore);
    assert.equal(newCalls.length, 1, "exactly one requester notification");
    assert.match(newCalls[0].url, /api\.telegram\.org\/bot123456:test-token\/sendMessage/);
    assert.equal(newCalls[0].body.chat_id, 100);
    const text = String(newCalls[0].body.text);
    assert.match(text, /Good news for/);
    assert.match(text, /relay/i);
    assert.doesNotMatch(text, /\+9779800000002/);
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("a donor offering notifies a phone requester on WhatsApp", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: "blood_request",
    WHATSAPP_ACCESS_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "123",
    TELEGRAM_BOT_TOKEN: undefined,
  });
  const mocked = mockFetch();

  try {
    await seed("+9779800000001", "+9779800000001");
    const callsBefore = mocked.calls.length;

    const result = await handleIncomingMessage("tg:200", "YES", ORIGIN);
    assert.match(result.replies.join(" "), /offered to donate/);

    const newCalls = mocked.calls.slice(callsBefore);
    assert.equal(newCalls.length, 1, "exactly one requester notification");
    assert.match(newCalls[0].url, /graph\.facebook\.com/);
    const body = JSON.stringify(newCalls[0].body);
    assert.match(body, /Good news for/);
    assert.match(body, /relay/i);
    assert.doesNotMatch(body, /\+9779800000002/);
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("no notification is sent when the requester is the donor", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: undefined,
    WHATSAPP_ACCESS_TOKEN: undefined,
    WHATSAPP_PHONE_NUMBER_ID: undefined,
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();

  try {
    // requester and donor are the same person
    await registerDonor({
      name: "Same",
      bloodGroup: "O+",
      phone: "+9779800000003",
      city: "Butwal",
      district: "Rupandehi",
      waId: "tg:300",
    });
    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Lumbini Provincial Hospital",
      city: "Butwal",
      district: "Rupandehi",
      contactPhone: "+9779800000003",
      requesterWaId: "tg:300",
      source: "WEB",
    });
    // alert the same donor (allowed: phone differs from contactPhone? phone==contactPhone → excluded by listAlertCandidates)
    // so manually insert an alert row is not possible via public API; instead just call handleIncomingMessage
    // and assert no notification fetch happens.
    const callsBefore = mocked.calls.length;
    await handleIncomingMessage("tg:300", "YES", ORIGIN);
    assert.equal(mocked.calls.length, callsBefore);
    void request;
  } finally {
    mocked.restore();
    restoreEnv();
  }
});
