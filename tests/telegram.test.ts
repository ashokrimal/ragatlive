import assert from "node:assert/strict";
import test from "node:test";

import {
  chunkMessage,
  sendTelegramMessage,
} from "../src/features/telegram/client";
import {
  stripWhatsAppMarkers,
  toTelegramHtml,
} from "../src/features/telegram/format";
import {
  TELEGRAM_SECRET_HEADER,
  verifyTelegramSecret,
} from "../src/features/telegram/verify";
import {
  commandText,
  handleTelegramUpdate,
  telegramMetricCommand,
  telegramPreferredLang,
  telegramSenderId,
} from "../src/features/telegram/updates";
import { clearBotMetrics, getBotMetrics } from "../src/server/metrics";
import { registerDonor } from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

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

test("metrics only count known Telegram command names", () => {
  assert.equal(telegramMetricCommand("/start"), "start");
  assert.equal(telegramMetricCommand("/help@RagatLiveBot"), "help");
  assert.equal(telegramMetricCommand("/done"), "done");
  assert.equal(telegramMetricCommand("DONE"), "done");
  assert.equal(telegramMetricCommand("PAUSE"), "pause");
  // Ordinary text must never become a command key: a free-form request
  // starts with a blood group, and a bare number could be a phone number.
  assert.equal(telegramMetricCommand("O+ 2 units Bir Hospital 9800000000"), "other");
  assert.equal(telegramMetricCommand("9800000000"), "other");
  assert.equal(telegramMetricCommand("hello there friend"), "hello");
  assert.equal(telegramMetricCommand("someone typed a whole sentence"), "other");
});

test("a Telegram message with ordinary text records only the other bucket", async () => {
  clearBotMetrics();
  const previous = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const mocked = mockFetch();
  try {
    const handled = await handleTelegramUpdate(
      {
        update_id: 99,
        message: {
          message_id: 100,
          from: { id: 888, first_name: "Sita" },
          chat: { id: 888 },
          text: "9800000000 please help with this private sentence",
        },
      },
      "https://ragatlive.test",
    );
    assert.equal(handled, true);
  } finally {
    mocked.restore();
    if (previous === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previous;
  }

  const metrics = getBotMetrics();
  assert.equal(metrics.commands.TELEGRAM.other, 1);
  assert.equal(metrics.commands.TELEGRAM["9800000000"], undefined);
  assert.equal(JSON.stringify(metrics.commands).includes("9800000000"), false);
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
    assert.equal(mocked.calls[0].body.parse_mode, "HTML");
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

test("WhatsApp markers become Telegram HTML instead of showing as asterisks", () => {
  assert.equal(
    toTelegramHtml("*RagatLive* — blood requests, live on the web."),
    "<b>RagatLive</b> — blood requests, live on the web.",
  );
  assert.equal(
    toTelegramHtml("Reply *DONE* to close it, or *CANCEL* to stop."),
    "Reply <b>DONE</b> to close it, or <b>CANCEL</b> to stop.",
  );
  assert.equal(
    toTelegramHtml("_PAUSE_ / _AVAILABLE_ — toggle matching"),
    "<i>PAUSE</i> / <i>AVAILABLE</i> — toggle matching",
  );
});

test("markers that are not formatting stay as typed", () => {
  // Arithmetic, phone numbers, snake_case and stray markers.
  assert.equal(toTelegramHtml("2 * 3 units"), "2 * 3 units");
  assert.equal(toTelegramHtml("Call 9800000000."), "Call 9800000000.");
  assert.equal(toTelegramHtml("some_name stays"), "some_name stays");
  assert.equal(toTelegramHtml("a*b"), "a<b>b</b>");
});

test("user text is escaped before it reaches Telegram", () => {
  assert.equal(
    toTelegramHtml("*<script>* & more"),
    "<b>&lt;script&gt;</b> &amp; more",
  );
});

test("unclosed markers are closed so the HTML is always valid", () => {
  assert.equal(toTelegramHtml("*RagatLive"), "<b>RagatLive</b>");
  assert.equal(toTelegramHtml("_PAUSE"), "<i>PAUSE</i>");
});

test("stripping markers leaves the words, for the plain-text fallback", () => {
  assert.equal(
    stripWhatsAppMarkers("✅ *R123 is live* — reply *DONE*"),
    "✅ R123 is live — reply DONE",
  );
  assert.equal(stripWhatsAppMarkers("_PAUSE_ / _AVAILABLE_"), "PAUSE / AVAILABLE");
  assert.equal(stripWhatsAppMarkers("some_name 2 * 3"), "some_name 2 * 3");
});

test("a rejected HTML message is resent as plain text, not dropped", async () => {
  const previous = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;

  const calls: Array<{ body: Record<string, unknown> }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init?: { body?: unknown }) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    calls.push({ body });
    return calls.length === 1
      ? new Response(JSON.stringify({ ok: false, description: "can't parse entities" }), {
          status: 400,
        })
      : new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 });
  }) as typeof fetch;

  try {
    const ok = await sendTelegramMessage(99, "*R123 is live*");
    assert.equal(ok, true);
  } finally {
    globalThis.fetch = original;
    if (previous === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previous;
  }

  assert.equal(calls.length, 2);
  assert.equal(calls[0].body.parse_mode, "HTML");
  assert.equal(calls[0].body.text, "<b>R123 is live</b>");
  assert.equal(calls[1].body.parse_mode, undefined);
  assert.equal(calls[1].body.text, "R123 is live");
});

test("telegramPreferredLang maps account language codes to dictionaries", () => {
  assert.equal(telegramPreferredLang({ id: 1, language_code: "ne" }), "ne");
  assert.equal(telegramPreferredLang({ id: 1, language_code: "ne-NP" }), "ne");
  assert.equal(telegramPreferredLang({ id: 1, language_code: "en" }), "en");
  assert.equal(telegramPreferredLang({ id: 1, language_code: "hi" }), undefined);
  assert.equal(telegramPreferredLang({ id: 1 }), undefined);
  assert.equal(telegramPreferredLang(undefined), undefined);
});

test("a Nepali Telegram account gets Nepali SCHEDULE summaries", async () => {
  clearMemoryStore();
  await registerDonor({
    name: "Nepali Telegram Donor",
    bloodGroup: "O+",
    phone: "+9779810009101",
    city: "Kathmandu",
    district: "Kathmandu",
    telegramUserId: "9101",
  });

  const previous = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const mocked = mockFetch();
  const sendUpdate = (updateId: number, text: string) =>
    handleTelegramUpdate(
      {
        update_id: updateId,
        message: {
          message_id: updateId,
          from: { id: 9101, first_name: "Sita", language_code: "ne" },
          chat: { id: 9101 },
          text,
        },
      },
      "https://ragatlive.test",
    );
  try {
    // No schedule yet: "SCHEDULE SHOW" has no Devanagari to detect, so the
    // language must come from the Telegram account language_code.
    assert.equal(await sendUpdate(20, "SCHEDULE SHOW"), true);
    let sent = mocked.calls.map((c) => String(c.body.text)).join("\n");
    assert.match(sent, /कुनै समय तालिका सेट छैन; जुनसुकै समय मिलान।/);
    assert.doesNotMatch(sent, /No schedule set/);

    mocked.calls.length = 0;
    assert.equal(await sendUpdate(21, "SCHEDULE Mon-Fri 09:00-17:00"), true);
    sent = mocked.calls.map((c) => String(c.body.text)).join("\n");
    assert.match(sent, /समय तालिका सुरक्षित:/);
    assert.match(sent, /सोम 09:00-17:00/);
    assert.doesNotMatch(sent, /Mon 09:00-17:00/);

    mocked.calls.length = 0;
    assert.equal(await sendUpdate(22, "SCHEDULE CLEAR"), true);
    sent = mocked.calls.map((c) => String(c.body.text)).join("\n");
    assert.match(sent, /समय सीमा हटाइयो। जुनसुकै समय मिलान।/);
    assert.doesNotMatch(sent, /Schedule cleared/);
  } finally {
    mocked.restore();
    if (previous === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previous;
  }
});
