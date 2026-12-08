import assert from "node:assert/strict";
import test from "node:test";

import {
  chunkMessage,
  sendTelegramMessage,
} from "../src/features/telegram/client";
import {
  TELEGRAM_SECRET_HEADER,
  verifyTelegramSecret,
} from "../src/features/telegram/verify";
import {
  commandText,
  handleTelegramUpdate,
  telegramSenderId,
} from "../src/features/telegram/updates";

/**
 * Telegram is a second transport onto the bot the WhatsApp webhook already
 * uses, so these tests cover the transport only: the secret check, the command
 * mapping, message splitting and the shape of what is sent back.
 */

const TOKEN = "123456:test-token";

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

test("only the registered secret is accepted", () => {
  assert.equal(verifyTelegramSecret("s3cret-s3cret-s3cret", "s3cret-s3cret-s3cret"), true);
  assert.equal(verifyTelegramSecret("s3cret-s3cret-s3cret", "s3cret-s3cret-s3creT"), false);
  assert.equal(verifyTelegramSecret("short", "s3cret-s3cret-s3cret"), false);
  assert.equal(verifyTelegramSecret(null, "s3cret-s3cret-s3cret"), false);
  assert.equal(verifyTelegramSecret("s3cret-s3cret-s3cret", ""), false);
  assert.equal(TELEGRAM_SECRET_HEADER, "x-telegram-bot-api-secret-token");
});

test("slash commands become words the parser already understands", () => {
  assert.equal(commandText("/start"), "start");
  assert.equal(commandText("/help@RagatLiveBot"), "help");
  assert.equal(commandText("/done"), "done");
  assert.equal(commandText("  O+ 2 units Bir Hospital 9800000000  "), "O+ 2 units Bir Hospital 9800000000");
});

test("telegram ids carry a namespace so they cannot look like a phone", () => {
  assert.equal(telegramSenderId(9812345678), "tg:9812345678");
});

test("a long reply is split under Telegram's limit and nothing is lost", () => {
  const text = Array.from(
    { length: 200 },
    (_, index) => `line ${index} ${"x".repeat(40)}`,
  ).join("\n");

  const chunks = chunkMessage(text, 500);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) assert.ok(chunk.length <= 500);
  assert.equal(chunks.join("\n"), text);
});

test("a reply is posted to the chat, with buttons on the last chunk", async () => {
  const previous = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const mocked = mockFetch();
  try {
    const ok = await sendTelegramMessage(4242, "Request R123 is live.", [
      [
        { text: "Mark done", callback_data: "DONE" },
        { text: "Cancel", callback_data: "CANCEL" },
      ],
    ]);

    assert.equal(ok, true);
    assert.equal(mocked.calls.length, 1);
    assert.match(mocked.calls[0].url, /\/sendMessage$/);
    assert.equal(mocked.calls[0].body.chat_id, 4242);
    assert.equal(mocked.calls[0].body.text, "Request R123 is live.");
    assert.deepEqual(mocked.calls[0].body.reply_markup, {
      inline_keyboard: [
        [
          { text: "Mark done", callback_data: "DONE" },
          { text: "Cancel", callback_data: "CANCEL" },
        ],
      ],
    });
  } finally {
    mocked.restore();
    if (previous === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previous;
  }
});

test("/start is answered in the sender's chat", async () => {
  const previous = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const mocked = mockFetch();
  try {
    const handled = await handleTelegramUpdate(
      {
        update_id: 10,
        message: {
          message_id: 11,
          from: { id: 777, first_name: "Sita" },
          chat: { id: 777 },
          text: "/start",
        },
      },
      "https://ragatlive.test",
    );

    assert.equal(handled, true);
    assert.equal(mocked.calls.length, 1);
    assert.equal(mocked.calls[0].body.chat_id, 777);
    assert.match(String(mocked.calls[0].body.text), /RagatLive/);
  } finally {
    mocked.restore();
    if (previous === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previous;
  }
});

test("a non-text message gets a hint instead of silence", async () => {
  const previous = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const mocked = mockFetch();
  try {
    const handled = await handleTelegramUpdate(
      {
        update_id: 12,
        message: { message_id: 13, from: { id: 778 }, chat: { id: 778 }, text: undefined },
      },
      "https://ragatlive.test",
    );

    assert.equal(handled, true);
    assert.match(String(mocked.calls[0]?.body.text), /only read text/i);
  } finally {
    mocked.restore();
    if (previous === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previous;
  }
});

test("an update with nothing to answer is acknowledged without a send", async () => {
  const previous = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const mocked = mockFetch();
  try {
    const handled = await handleTelegramUpdate(
      { update_id: 14, message: { from: { id: 779 } } },
      "https://ragatlive.test",
    );
    assert.equal(handled, false);
    assert.equal(mocked.calls.length, 0);
  } finally {
    mocked.restore();
    if (previous === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previous;
  }
});
