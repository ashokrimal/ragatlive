import assert from "node:assert/strict";
import test from "node:test";

import {
  isPhoneVerified,
  pendingTelegramVerificationForChat,
  startTelegramVerification,
} from "../src/server/db";
import {
  TELEGRAM_SECRET_HEADER,
} from "../src/features/telegram/verify";
import { POST as telegramWebhook } from "../src/app/api/webhooks/telegram/route";

const SECRET = "test-telegram-secret-0123456789";
const TOKEN = "123456:test-token";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function mockFetch() {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: unknown, init?: { body?: unknown }) => {
    calls.push({
      url: String(url),
      body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
    });
    return new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 });
  }) as typeof fetch;
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

function withTelegram() {
  const previous = {
    token: process.env.TELEGRAM_BOT_TOKEN,
    secret: process.env.TELEGRAM_WEBHOOK_SECRET,
  };
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  process.env.TELEGRAM_WEBHOOK_SECRET = SECRET;
  clearMemoryStore();
  return () => {
    if (previous.token === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previous.token;
    if (previous.secret === undefined) delete process.env.TELEGRAM_WEBHOOK_SECRET;
    else process.env.TELEGRAM_WEBHOOK_SECRET = previous.secret;
    clearMemoryStore();
  };
}

async function deliver(
  update: Record<string, unknown>,
  headerSecret: string | null = SECRET,
): Promise<Response> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (headerSecret !== null) headers[TELEGRAM_SECRET_HEADER] = headerSecret;
  return telegramWebhook(
    new Request("https://ragatlive.test/api/webhooks/telegram", {
      method: "POST",
      headers,
      body: JSON.stringify(update),
    }),
  );
}

test("a signed verify deep link asks for the donor's own contact", async () => {
  const restore = withTelegram();
  const mocked = mockFetch();
  try {
    const { token } = await startTelegramVerification("9812345699");
    const response = await deliver({
      update_id: 9001,
      message: {
        message_id: 1,
        from: { id: 501, first_name: "Sita" },
        chat: { id: 501 },
        text: `/start verify_${token}`,
      },
    });

    assert.equal(response.status, 200);
    assert.equal(mocked.calls.length, 1);
    assert.equal(mocked.calls[0].body.chat_id, 501);
    assert.deepEqual(mocked.calls[0].body.reply_markup, {
      keyboard: [[{ text: "Share my phone number", request_contact: true }]],
      resize_keyboard: true,
      one_time_keyboard: true,
    });

    const pending = await pendingTelegramVerificationForChat(501);
    assert.equal(pending?.phone, "+9779812345699");
  } finally {
    mocked.restore();
    restore();
  }
});

test("a signed own-contact message completes verification once", async () => {
  const restore = withTelegram();
  const mocked = mockFetch();
  try {
    const { token } = await startTelegramVerification("9812345698");
    await deliver({
      update_id: 9002,
      message: {
        message_id: 2,
        from: { id: 502 },
        chat: { id: 502 },
        text: `/start verify_${token}`,
      },
    });

    const response = await deliver({
      update_id: 9003,
      message: {
        message_id: 3,
        from: { id: 502 },
        chat: { id: 502 },
        contact: { phone_number: "+977 9812345698", user_id: 502 },
      },
    });

    assert.equal(response.status, 200);
    assert.match(String(mocked.calls.at(-1)?.body.text), /Phone verified/);
    assert.equal(await isPhoneVerified("9812345698"), true);
    assert.equal(await pendingTelegramVerificationForChat(502), null);
  } finally {
    mocked.restore();
    restore();
  }
});

test("a forwarded contact cannot verify the donor", async () => {
  const restore = withTelegram();
  const mocked = mockFetch();
  try {
    const { token } = await startTelegramVerification("9812345697");
    await deliver({
      update_id: 9004,
      message: {
        message_id: 4,
        from: { id: 503 },
        chat: { id: 503 },
        text: `/start verify_${token}`,
      },
    });
    const before = mocked.calls.length;

    const response = await deliver({
      update_id: 9005,
      message: {
        message_id: 5,
        from: { id: 503 },
        chat: { id: 503 },
        contact: { phone_number: "+9779812345697", user_id: 999 },
      },
    });

    assert.equal(response.status, 200);
    assert.match(String(mocked.calls.at(-1)?.body.text), /forwarded contact cannot verify/i);
    assert.equal(mocked.calls.length, before + 1);
    assert.equal(await isPhoneVerified("9812345697"), false);
    assert.ok(await pendingTelegramVerificationForChat(503));
  } finally {
    mocked.restore();
    restore();
  }
});

test("a bad secret is rejected before the update is handled", async () => {
  const restore = withTelegram();
  const mocked = mockFetch();
  try {
    const { token } = await startTelegramVerification("9812345696");
    const response = await deliver(
      {
        update_id: 9006,
        message: {
          message_id: 6,
          from: { id: 504 },
          chat: { id: 504 },
          text: `/start verify_${token}`,
        },
      },
      "wrong-secret-0123456789",
    );

    assert.equal(response.status, 401);
    assert.equal(mocked.calls.length, 0);
    assert.equal(await pendingTelegramVerificationForChat(504), null);
  } finally {
    mocked.restore();
    restore();
  }
});

test("a missing secret fails closed", async () => {
  const restore = withTelegram();
  delete process.env.TELEGRAM_WEBHOOK_SECRET;
  const mocked = mockFetch();
  try {
    const response = await deliver({
      update_id: 9007,
      message: { message_id: 7, from: { id: 505 }, chat: { id: 505 }, text: "/help" },
    });

    assert.equal(response.status, 503);
    assert.equal(mocked.calls.length, 0);
  } finally {
    mocked.restore();
    restore();
  }
});

test("a duplicate update is acknowledged without a second reply", async () => {
  const restore = withTelegram();
  const mocked = mockFetch();
  try {
    const update = {
      update_id: 9008,
      message: { message_id: 8, from: { id: 506 }, chat: { id: 506 }, text: "/help" },
    };
    const first = await deliver(update);
    const callsAfterFirst = mocked.calls.length;
    const second = await deliver(update);

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.deepEqual(await second.json(), { ok: true, duplicate: true });
    assert.equal(mocked.calls.length, callsAfterFirst);
  } finally {
    mocked.restore();
    restore();
  }
});
