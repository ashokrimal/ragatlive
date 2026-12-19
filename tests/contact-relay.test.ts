import assert from "node:assert/strict";
import test from "node:test";

import { handleIncomingMessage } from "@/features/whatsapp/handlers";
import {
  closeContactRelaysForRequest,
  closeStaleRelays,
  createContactRelay,
  createRequest,
  getContactRelayByCode,
  listAbuseReports,
  recordRelayMessage,
  registerDonor,
  RELAY_MESSAGE_CAP,
} from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";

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

test("RELAY forwards a donor message to the requester via WhatsApp", async () => {
  clearMemoryStore();
  resetRateLimitClient();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: "blood_request",
    WHATSAPP_ACCESS_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "123",
    TELEGRAM_BOT_TOKEN: undefined,
  });
  const mocked = mockFetch();
  try {
    const requesterPhone = "+9779800000001";
    await registerDonor({
      name: "Requester",
      bloodGroup: "O+",
      phone: requesterPhone,
      city: "Butwal",
      district: "Rupandehi",
      waId: requesterPhone,
    });
    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Lumbini Provincial Hospital",
      city: "Butwal",
      district: "Rupandehi",
      contactPhone: requesterPhone,
      requesterWaId: requesterPhone,
      source: "WEB",
    });
    const relay = await createContactRelay({
      requestId: request.id,
      donorPhone: "+9779800000002",
      donorWaId: "tg:200",
      requesterWaId: requesterPhone,
    });

    const callsBefore = mocked.calls.length;
    const result = await handleIncomingMessage(
      "tg:200",
      `RELAY ${relay.code} hello from donor`,
      ORIGIN,
    );
    assert.match(result.replies.join(" "), /Message sent via RagatLive relay/);

    const newCalls = mocked.calls.slice(callsBefore);
    assert.equal(newCalls.length, 1, "exactly one forwarded message");
    assert.match(newCalls[0].url, /graph\.facebook\.com/);
    const body = JSON.stringify(newCalls[0].body);
    assert.match(body, /via RagatLive relay/);
    assert.match(body, /hello from donor/);
    // No raw phone numbers leak into the forwarded body.
    assert.doesNotMatch(body, /\+9779800000001/);
    assert.doesNotMatch(body, /\+9779800000002/);
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("RELAY forwards a requester message to the donor via Telegram", async () => {
  clearMemoryStore();
  resetRateLimitClient();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: undefined,
    WHATSAPP_ACCESS_TOKEN: undefined,
    WHATSAPP_PHONE_NUMBER_ID: undefined,
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();
  try {
    const requesterPhone = "+9779800000001";
    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Lumbini Provincial Hospital",
      city: "Butwal",
      district: "Rupandehi",
      contactPhone: requesterPhone,
      requesterWaId: requesterPhone,
      source: "WEB",
    });
    const relay = await createContactRelay({
      requestId: request.id,
      donorPhone: "+9779800000002",
      donorWaId: "tg:200",
      requesterWaId: requesterPhone,
    });

    const callsBefore = mocked.calls.length;
    const result = await handleIncomingMessage(
      requesterPhone,
      `RELAY ${relay.code} hi from family`,
      ORIGIN,
    );
    assert.match(result.replies.join(" "), /Message sent via RagatLive relay/);

    const newCalls = mocked.calls.slice(callsBefore);
    assert.equal(newCalls.length, 1, "exactly one forwarded message");
    assert.match(newCalls[0].url, /api\.telegram\.org/);
    assert.equal(newCalls[0].body.chat_id, 200);
    const text = String(newCalls[0].body.text);
    assert.match(text, /via RagatLive relay/);
    assert.match(text, /hi from family/);
    assert.doesNotMatch(text, /\+9779800000001/);
    assert.doesNotMatch(text, /\+9779800000002/);
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("RELAY with unknown code does not forward", async () => {
  clearMemoryStore();
  resetRateLimitClient();
  const restoreEnv = withEnv({
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();
  try {
    const callsBefore = mocked.calls.length;
    const result = await handleIncomingMessage(
      "tg:200",
      "RELAY ZZZZZZ hello",
      ORIGIN,
    );
    assert.match(result.replies.join(" "), /not found or already closed/);
    assert.equal(mocked.calls.length, callsBefore, "no fetch on unknown code");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("RELAY on a closed relay does not forward", async () => {
  clearMemoryStore();
  resetRateLimitClient();
  const restoreEnv = withEnv({
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();
  try {
    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Lumbini Provincial Hospital",
      city: "Butwal",
      district: "Rupandehi",
      contactPhone: "+9779800000001",
      requesterWaId: "+9779800000001",
      source: "WEB",
    });
    const relay = await createContactRelay({
      requestId: request.id,
      donorPhone: "+9779800000002",
      donorWaId: "tg:200",
      requesterWaId: "+9779800000001",
    });
    await closeContactRelaysForRequest(request.id);

    const callsBefore = mocked.calls.length;
    const result = await handleIncomingMessage(
      "tg:200",
      `RELAY ${relay.code} hello`,
      ORIGIN,
    );
    assert.match(result.replies.join(" "), /not found or already closed/);
    assert.equal(mocked.calls.length, callsBefore, "no fetch on closed relay");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("RELAY is rate-limited per sender", async () => {
  clearMemoryStore();
  resetRateLimitClient();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: "blood_request",
    WHATSAPP_ACCESS_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "123",
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();
  try {
    const requesterPhone = "+9779800000001";
    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Lumbini Provincial Hospital",
      city: "Butwal",
      district: "Rupandehi",
      contactPhone: requesterPhone,
      requesterWaId: requesterPhone,
      source: "WEB",
    });
    const relay = await createContactRelay({
      requestId: request.id,
      donorPhone: "+9779800000002",
      donorWaId: "tg:200",
      requesterWaId: requesterPhone,
    });

    // Exhaust the limit (20).
    for (let i = 0; i < 20; i++) {
      await handleIncomingMessage("tg:200", `RELAY ${relay.code} msg${i}`, ORIGIN);
    }
    const result = await handleIncomingMessage(
      "tg:200",
      `RELAY ${relay.code} one more`,
      ORIGIN,
    );
    assert.match(result.replies.join(" "), /Too many relay messages/);
  } finally {
    mocked.restore();
    restoreEnv();
  }
});
test("RELAY REPORT records a report in the moderation queue", async () => {
  clearMemoryStore();
  resetRateLimitClient();
  const restoreEnv = withEnv({
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();
  try {
    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Lumbini Provincial Hospital",
      city: "Butwal",
      district: "Rupandehi",
      contactPhone: "+9779800000001",
      requesterWaId: "+9779800000001",
      source: "WEB",
    });
    const relay = await createContactRelay({
      requestId: request.id,
      donorPhone: "+9779800000002",
      donorWaId: "tg:200",
      requesterWaId: "+9779800000001",
    });

    const result = await handleIncomingMessage(
      "tg:200",
      `RELAY ${relay.code} REPORT spammy behaviour`,
      ORIGIN,
    );
    assert.match(result.replies.join(" "), /Report received for relay/);

    const reports = await listAbuseReports(request.shortCode);
    assert.equal(reports.length, 1);
    assert.equal(reports[0].reason, "relay");
    assert.equal(reports[0].details, "spammy behaviour");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("RELAY BLOCK closes the relay", async () => {
  clearMemoryStore();
  resetRateLimitClient();
  const restoreEnv = withEnv({
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();
  try {
    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Lumbini Provincial Hospital",
      city: "Butwal",
      district: "Rupandehi",
      contactPhone: "+9779800000001",
      requesterWaId: "+9779800000001",
      source: "WEB",
    });
    const relay = await createContactRelay({
      requestId: request.id,
      donorPhone: "+9779800000002",
      donorWaId: "tg:200",
      requesterWaId: "+9779800000001",
    });

    const result = await handleIncomingMessage(
      "tg:200",
      `RELAY ${relay.code} BLOCK`,
      ORIGIN,
    );
    assert.match(result.replies.join(" "), /now closed/);

    const second = await handleIncomingMessage(
      "tg:200",
      `RELAY ${relay.code} hello`,
      ORIGIN,
    );
    assert.match(second.replies.join(" "), /not found or already closed/);
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("RELAY closes after reaching the message cap", async () => {
  clearMemoryStore();
  resetRateLimitClient();
  const restoreEnv = withEnv({
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();
  try {
    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Lumbini Provincial Hospital",
      city: "Butwal",
      district: "Rupandehi",
      contactPhone: "+9779800000001",
      requesterWaId: "+9779800000001",
      source: "WEB",
    });
    const relay = await createContactRelay({
      requestId: request.id,
      donorPhone: "+9779800000002",
      donorWaId: "tg:200",
      requesterWaId: "+9779800000001",
    });

    for (let i = 0; i < RELAY_MESSAGE_CAP; i++) {
      await recordRelayMessage({
        relayId: relay.id,
        senderWaId: "tg:200",
        body: `msg ${i}`,
      });
    }

    const callsBefore = mocked.calls.length;
    const result = await handleIncomingMessage(
      "tg:200",
      `RELAY ${relay.code} one more`,
      ORIGIN,
    );
    assert.match(result.replies.join(" "), /reached its message limit/);
    assert.equal(mocked.calls.length, callsBefore, "no fetch at cap");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("stale relays close after seven days of inactivity", async () => {
  clearMemoryStore();
  resetRateLimitClient();
  const restoreEnv = withEnv({
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();
  try {
    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Lumbini Provincial Hospital",
      city: "Butwal",
      district: "Rupandehi",
      contactPhone: "+9779800000001",
      requesterWaId: "+9779800000001",
      source: "WEB",
    });
    const relay = await createContactRelay({
      requestId: request.id,
      donorPhone: "+9779800000002",
      donorWaId: "tg:200",
      requesterWaId: "+9779800000001",
    });

    const store = (globalThis as unknown as {
      __ragatLiveMemoryDb: { contactRelays: Array<{ id: string; createdAt: string }> };
    }).__ragatLiveMemoryDb;
    const stored = store.contactRelays.find((r) => r.id === relay.id);
    if (stored) {
      stored.createdAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    }

    const closed = await closeStaleRelays(new Date());
    assert.equal(closed, 1);

    const fetched = await getContactRelayByCode(relay.code);
    assert.equal(fetched?.status, "CLOSED");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});
