import assert from "node:assert/strict";
import test from "node:test";

import {
  DISCORD_PERMISSIONS,
  discordBotInvite,
  telegramBot,
  whatsappBot,
} from "../src/server/bot-links";

test("WhatsApp link normalises the number and formats a Nepali number", () => {
  const bot = whatsappBot({ WHATSAPP_BOT_NUMBER: "+977 98-1234-5678" });
  assert.deepEqual(bot, {
    href: "https://wa.me/9779812345678?text=Blood%20group%3A%20%0AHospital%3A%20%0AContact%3A%20",
    display: "+977 98-1234-5678",
  });
});

test("WhatsApp shows a non-Nepali number without broken grouping", () => {
  const bot = whatsappBot({ WHATSAPP_BOT_NUMBER: "+1 415 555 0123" });
  assert.deepEqual(bot, {
    href: "https://wa.me/14155550123?text=Blood%20group%3A%20%0AHospital%3A%20%0AContact%3A%20",
    display: "+1 415 555 0123",
  });
});

test("WhatsApp rejects the Meta test number in the US 555 range", () => {
  assert.equal(whatsappBot({ WHATSAPP_BOT_NUMBER: "+1 555 141 8907" }), null);
  assert.equal(whatsappBot({ WHATSAPP_BOT_NUMBER: "15551418907" }), null);
});

test("WhatsApp is unavailable without a usable number", () => {
  assert.equal(whatsappBot({}), null);
  assert.equal(whatsappBot({ WHATSAPP_BOT_NUMBER: "12345" }), null);
  assert.equal(whatsappBot({ WHATSAPP_BOT_NUMBER: "not a number" }), null);
});

test("Telegram accepts a username with or without @", () => {
  assert.deepEqual(telegramBot({ TELEGRAM_BOT_USERNAME: "@RagatLiveBot" }), {
    href: "https://t.me/RagatLiveBot",
    handle: "@RagatLiveBot",
  });
  assert.deepEqual(telegramBot({ TELEGRAM_BOT_USERNAME: "RagatLiveBot" }), {
    href: "https://t.me/RagatLiveBot",
    handle: "@RagatLiveBot",
  });
});

test("Telegram falls back to the public variable", () => {
  assert.deepEqual(
    telegramBot({ NEXT_PUBLIC_TELEGRAM_BOT_USERNAME: "@RagatLiveBot" }),
    { href: "https://t.me/RagatLiveBot", handle: "@RagatLiveBot" },
  );
});

test("Telegram rejects an empty or malformed username", () => {
  assert.equal(telegramBot({}), null);
  assert.equal(telegramBot({ TELEGRAM_BOT_USERNAME: "@" }), null);
  assert.equal(telegramBot({ TELEGRAM_BOT_USERNAME: "bad name!" }), null);
  assert.equal(telegramBot({ TELEGRAM_BOT_USERNAME: "abc" }), null);
});

test("Discord invite carries the app id, scopes and minimum permissions", () => {
  const url = discordBotInvite({
    DISCORD_APPLICATION_ID: "1580101273787834490",
  });
  assert.ok(url);
  assert.match(url, /client_id=1580101273787834490/);
  assert.match(url, /scope=bot%20applications\.commands/);
  assert.match(url, new RegExp(`permissions=${DISCORD_PERMISSIONS}`));
  assert.equal(DISCORD_PERMISSIONS, "2147568640");
});

test("Discord invite is unavailable without a numeric application id", () => {
  assert.equal(discordBotInvite({}), null);
  assert.equal(discordBotInvite({ DISCORD_APPLICATION_ID: "123" }), null);
  assert.equal(
    discordBotInvite({ DISCORD_APPLICATION_ID: "client-id-here" }),
    null,
  );
});
