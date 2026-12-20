import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";

import {
  handleTelegramUpdate,
  isTelegramGroupChat,
  isTelegramGroupCommand,
  telegramCommandWord,
  TELEGRAM_GROUP_PRIVATE_HINT,
  type TelegramUpdate,
} from "../src/features/telegram/updates";
import {
  isDiscordGuildInteraction,
} from "../src/features/discord/interactions";
import { POST as discordWebhook } from "../src/app/api/webhooks/discord/route";

const TOKEN = "123456:group-test-token";
const ORIGIN = "https://ragatlive.test";

function clearStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function mockTelegramFetch() {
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

const GROUP_CHAT = { id: -1001234567890, type: "supergroup" };

async function withTelegramMock(fn: (mocked: ReturnType<typeof mockTelegramFetch>) => Promise<void>) {
  const previous = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const mocked = mockTelegramFetch();
  clearStore();
  try {
    await fn(mocked);
  } finally {
    mocked.restore();
    if (previous === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previous;
  }
}

function groupMessage(text: string | undefined, extra: Record<string, unknown> = {}): TelegramUpdate {
  return {
    update_id: Math.floor(Math.random() * 1_000_000),
    message: {
      message_id: 1,
      from: { id: 8001, first_name: "Sita" },
      chat: GROUP_CHAT,
      text,
      ...extra,
    },
  };
}

test("group chats are recognised by type or a negative id", () => {
  assert.equal(isTelegramGroupChat({ id: -1001 }), true);
  assert.equal(isTelegramGroupChat({ id: 5, type: "group" }), true);
  assert.equal(isTelegramGroupChat({ id: 5, type: "supergroup" }), true);
  assert.equal(isTelegramGroupChat({ id: 5, type: "private" }), false);
  assert.equal(isTelegramGroupChat({ id: 5 }), false);
  assert.equal(isTelegramGroupChat(undefined), false);
});

test("only public slash commands are allowed in a group", () => {
  assert.equal(telegramCommandWord("/help@RagatLiveBot"), "help");
  assert.equal(telegramCommandWord("hello"), null);
  assert.equal(isTelegramGroupCommand("/board Kathmandu"), true);
  assert.equal(isTelegramGroupCommand("/support"), true);
  assert.equal(isTelegramGroupCommand("/id"), true);
  assert.equal(isTelegramGroupCommand("/need O+ 2 units Bir Hospital 9800000000"), false);
  assert.equal(isTelegramGroupCommand("/donor"), false);
  assert.equal(isTelegramGroupCommand("status"), false);
});

test("ordinary group chatter is ignored in privacy mode", async () => {
  await withTelegramMock(async (mocked) => {
    const handled = await handleTelegramUpdate(
      groupMessage("please water my plants"),
      ORIGIN,
    );
    assert.equal(handled, false);
    assert.equal(mocked.calls.length, 0);
  });
});

test("a public command works in a group", async () => {
  await withTelegramMock(async (mocked) => {
    const handled = await handleTelegramUpdate(
      groupMessage("/help@RagatLiveBot"),
      ORIGIN,
    );
    assert.equal(handled, true);
    assert.equal(mocked.calls.length, 1);
    assert.equal(mocked.calls[0].body.chat_id, GROUP_CHAT.id);
    assert.match(String(mocked.calls[0].body.text), /RagatLive/);
  });
});

test("a private command in a group is redirected to a private chat", async () => {
  await withTelegramMock(async (mocked) => {
    const handled = await handleTelegramUpdate(
      groupMessage("/need O+ 2 units Bir Hospital Kathmandu 9800000000"),
      ORIGIN,
    );
    assert.equal(handled, true);
    assert.equal(mocked.calls.length, 1);
    assert.match(String(mocked.calls[0].body.text), /private chat/i);
    assert.match(
      String(mocked.calls[0].body.text),
      new RegExp(TELEGRAM_GROUP_PRIVATE_HINT.slice(0, 20)),
    );
  });
});

test("a shared contact never completes verification in a group", async () => {
  await withTelegramMock(async (mocked) => {
    const handled = await handleTelegramUpdate(
      groupMessage(undefined, {
        contact: { phone_number: "+9779812345678", user_id: 8001 },
      }),
      ORIGIN,
    );
    assert.equal(handled, false);
    assert.equal(mocked.calls.length, 0);
  });
});

test("inline buttons in a group are acknowledged but not acted on", async () => {
  await withTelegramMock(async (mocked) => {
    const handled = await handleTelegramUpdate(
      {
        update_id: 777,
        callback_query: {
          id: "cb-1",
          from: { id: 8001 },
          data: "DONE",
          message: { chat: GROUP_CHAT, message_id: 9 },
        },
      },
      ORIGIN,
    );
    assert.equal(handled, true);
    assert.equal(mocked.calls.length, 1);
    assert.match(mocked.calls[0].url, /answerCallbackQuery$/);
    assert.equal(
      mocked.calls.some((call) => /sendMessage$/.test(call.url)),
      false,
    );
  });
});

function rawPublicKey(key: KeyObject): string {
  const der = key.export({ format: "der", type: "spki" });
  return der.subarray(der.length - 32).toString("hex");
}

async function signedDiscord(
  interaction: Record<string, unknown>,
  privateKey: KeyObject,
): Promise<Response> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify(interaction);
  const signature = sign(null, Buffer.from(`${timestamp}${body}`), privateKey).toString(
    "hex",
  );
  return discordWebhook(
    new Request(`${ORIGIN}/api/webhooks/discord`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-signature-ed25519": signature,
        "x-signature-timestamp": timestamp,
      },
      body,
    }),
  );
}

test("Discord server interactions are detected by guild_id", () => {
  assert.equal(isDiscordGuildInteraction({ id: "1", type: 2, guild_id: "g1" }), true);
  assert.equal(isDiscordGuildInteraction({ id: "1", type: 2 }), false);
  assert.equal(isDiscordGuildInteraction({ id: "1", type: 2, guild_id: "   " }), false);
});

test("Discord server replies are ephemeral, direct messages are not", async () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const previous = process.env.DISCORD_PUBLIC_KEY;
  process.env.DISCORD_PUBLIC_KEY = rawPublicKey(publicKey);
  clearStore();

  try {
    const guild = await signedDiscord(
      {
        id: `guild-help-${Date.now()}`,
        type: 2,
        guild_id: "server-1",
        data: { name: "help" },
        member: { user: { id: "900001", username: "donor" } },
      },
      privateKey,
    );
    assert.equal(guild.status, 200);
    const guildData = (await guild.json()) as {
      type?: number;
      data?: { content?: string; flags?: number };
    };
    assert.equal(guildData.type, 4);
    assert.equal(guildData.data?.flags, 64);
    assert.match(guildData.data?.content ?? "", /RagatLive/);

    const direct = await signedDiscord(
      {
        id: `dm-help-${Date.now()}`,
        type: 2,
        data: { name: "help" },
        user: { id: "900002", username: "donor" },
      },
      privateKey,
    );
    const directData = (await direct.json()) as {
      type?: number;
      data?: { content?: string; flags?: number };
    };
    assert.equal(directData.data?.flags, undefined);
  } finally {
    if (previous === undefined) delete process.env.DISCORD_PUBLIC_KEY;
    else process.env.DISCORD_PUBLIC_KEY = previous;
  }
});
