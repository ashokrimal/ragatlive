import assert from "node:assert/strict";
import test, { after } from "node:test";

import {
  handleDiscordInteraction,
  type DiscordInteraction,
} from "../src/features/discord/interactions";
import { handleTelegramUpdate } from "../src/features/telegram/updates";
import { handleIncomingMessage } from "../src/features/whatsapp/handlers";
import { getDonorByPhone } from "../src/server/db";

/**
 * One conversation list for every bot channel (#123).
 *
 * WhatsApp, Telegram and Discord share one bot brain, but each transport maps
 * a message onto it in its own way. A change can fix one channel and break
 * another. This file holds the same conversations once, runs each one through
 * every transport with fake clients, and fails when a channel answers
 * differently.
 *
 * To cover a new command, add one row to `CONVERSATIONS`. A row has the plain
 * text a person types, the reply each channel must give, and (for Discord only)
 * the slash command that carries the same message.
 */

const ORIGIN = "https://ragatlive.test";

// Without a token the Telegram client refuses to send, so the test could not
// see the reply. The fake fetch below never leaves the process.
process.env.TELEGRAM_BOT_TOKEN = "123456:conversation-test-token";

type Channel = "whatsapp" | "telegram" | "discord";

const CHANNELS: Channel[] = ["whatsapp", "telegram", "discord"];

interface DiscordCommand {
  command: string;
  options?: Array<{ name: string; value: string }>;
}

interface Turn {
  /** Plain text a person types. `{phone}` becomes the channel's test number. */
  text: string;
  /** Every reply from this turn must match every pattern. */
  expect: RegExp[];
  /** Discord has no free text, so each row names its slash command. */
  discord: DiscordCommand;
}

interface Conversation {
  name: string;
  turns: Turn[];
  /** Channels that understand free text for this row. Default: all three. */
  channels?: Channel[];
  /** State check after the last turn, for the channel's own test number. */
  verify?: (phone: string) => Promise<void>;
}

const CONVERSATIONS: Conversation[] = [
  {
    name: "help lists the bot commands",
    turns: [
      {
        text: "help",
        expect: [/RagatLive/, /need|donor/i],
        discord: { command: "help" },
      },
    ],
  },
  {
    name: "an unknown message gets guidance, not silence",
    channels: ["whatsapp", "telegram"],
    turns: [
      {
        text: "please water my plants",
        expect: [/didn't catch that/i],
        discord: { command: "help" },
      },
    ],
  },
  {
    name: "a status check with no request says so",
    turns: [
      {
        text: "status",
        expect: [/no active request/i],
        discord: { command: "status" },
      },
    ],
  },
  {
    name: "closing without a request says so",
    turns: [
      {
        text: "done",
        expect: [/couldn't find an active request/i],
        discord: { command: "done" },
      },
    ],
  },
  {
    name: "a request is posted, read back and closed",
    turns: [
      {
        text: "O+ 2 units Bir Hospital Kathmandu {phone}",
        expect: [/is live/, /R[A-Z0-9]{8}/, /r\/R[A-Z0-9]{8}/],
        discord: {
          command: "need",
          options: [
            { name: "message", value: "O+ 2 units Bir Hospital Kathmandu {phone}" },
          ],
        },
      },
      {
        text: "status",
        expect: [/ACTIVE/, /R[A-Z0-9]{8}/],
        discord: { command: "status" },
      },
      {
        text: "done",
        expect: [/FULFILLED/],
        discord: { command: "done" },
      },
    ],
  },
  {
    name: "a donor registers, pauses, resumes, donates and changes visibility",
    turns: [
      {
        text: "Register donor AB+ Kathmandu {phone}",
        expect: [/registered as an/, /AB\+/],
        discord: {
          command: "donor",
          options: [
            { name: "phone", value: "{phone}" },
            { name: "blood_group", value: "AB+" },
            { name: "district", value: "Kathmandu" },
          ],
        },
      },
      {
        text: "pause",
        expect: [/paused/i],
        discord: { command: "pause" },
      },
      {
        text: "available",
        expect: [/available for matching again/],
        discord: { command: "available" },
      },
      {
        text: "donated",
        expect: [/90-day cooldown/],
        discord: { command: "donated" },
      },
      {
        text: "public on",
        expect: [/public donor directory/],
        discord: {
          command: "public",
          options: [{ name: "state", value: "on" }],
        },
      },
      {
        text: "public off",
        expect: [/hidden from the donor directory/],
        discord: {
          command: "public",
          options: [{ name: "state", value: "off" }],
        },
      },
    ],
    async verify(phone) {
      const donor = await getDonorByPhone(`+977${phone}`);
      assert.equal(donor?.isAvailable, true, "donor is available again");
      assert.equal(donor?.donationCount, 1, "the donation was recorded");
      assert.equal(donor?.publicListed, false, "the donor is hidden again");
      assert.match(donor?.phone ?? "", /^\+9779/, "the phone stays private but stored");
    },
  },
  {
    name: "a Nepali greeting gets the Nepali help",
    channels: ["whatsapp", "telegram"],
    turns: [
      {
        text: "नमस्ते",
        expect: [/रगत अनुरोध/],
        discord: { command: "help" },
      },
    ],
  },
];

function fill(text: string, phone: string): string {
  return text.replaceAll("{phone}", phone);
}

/**
 * A unique 10-digit test number per conversation and channel. Unique numbers
 * keep the donors, requests, sessions and rate limits of one channel out of
 * another channel's test.
 */
function phoneFor(conversationIndex: number, channelIndex: number): string {
  return String(9800000000 + conversationIndex * 100 + channelIndex * 10);
}

/** Telegram and Discord ids: numbers, never a phone number. */
function numericIdFor(conversationIndex: number, channelIndex: number): string {
  return String(9000000000 + conversationIndex * 100 + channelIndex * 10);
}

function discordInteraction(
  userId: string,
  command: DiscordCommand,
  phone: string,
): DiscordInteraction {
  return {
    id: `conversation-${userId}-${command.command}`,
    type: 2,
    data: {
      name: command.command,
      options: (command.options ?? []).map((option) => ({
        name: option.name,
        value: fill(option.value, phone),
      })),
    },
    member: { user: { id: userId, username: "test-donor" } },
    locale: "en-US",
  };
}

/** Send one WhatsApp message through the shared brain. */
async function whatsappReply(sender: string, text: string): Promise<string> {
  const result = await handleIncomingMessage(sender, text, ORIGIN);
  return result.replies.join("\n");
}

/**
 * Send one Telegram update with a fake Bot API, and return the text the bot
 * tried to send back. No network call leaves the process.
 */
async function telegramReply(
  senderId: string,
  text: string,
): Promise<string> {
  const calls: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init?: { body?: unknown }) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as { text?: string };
    if (body.text) calls.push(body.text);
    return new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 });
  }) as typeof fetch;

  try {
    await handleTelegramUpdate(
      {
        update_id: Number(`${Date.now()}`.slice(-6)),
        message: {
          message_id: Number(`${Date.now()}`.slice(-6)),
          from: { id: Number(senderId) },
          chat: { id: Number(senderId) },
          text,
        },
      },
      ORIGIN,
    );
  } finally {
    globalThis.fetch = original;
  }

  return calls.join("\n");
}

async function replyFor(
  channel: Channel,
  conversationIndex: number,
  channelIndex: number,
  turn: Turn,
): Promise<string> {
  const phone = phoneFor(conversationIndex, channelIndex);
  const text = fill(turn.text, phone);

  if (channel === "whatsapp") {
    return whatsappReply(`+977${phone}`, text);
  }
  if (channel === "telegram") {
    return telegramReply(numericIdFor(conversationIndex, channelIndex), text);
  }

  return handleDiscordInteraction(
    discordInteraction(
      numericIdFor(conversationIndex, channelIndex),
      turn.discord,
      phone,
    ),
    ORIGIN,
  );
}

for (const [conversationIndex, conversation] of CONVERSATIONS.entries()) {
  const channels = conversation.channels ?? CHANNELS;

  for (const channel of channels) {
    const channelIndex = CHANNELS.indexOf(channel);

    test(`${channel}: ${conversation.name}`, async () => {
      for (const turn of conversation.turns) {
        const reply = await replyFor(
          channel,
          conversationIndex,
          channelIndex,
          turn,
        );

        assert.ok(
          reply.trim().length > 0,
          `${channel} sent no reply to "${fill(turn.text, phoneFor(conversationIndex, channelIndex))}"`,
        );

        for (const pattern of turn.expect) {
          assert.match(
            reply,
            pattern,
            `${channel} answered "${fill(turn.text, phoneFor(conversationIndex, channelIndex))}" with:\n${reply}`,
          );
        }
      }

      if (conversation.verify) {
        await conversation.verify(phoneFor(conversationIndex, channelIndex));
      }
    });
  }
}

/** The issue asks for a short coverage summary per channel. */
after(() => {
  for (const channel of CHANNELS) {
    const total = CONVERSATIONS.length;
    const covered = CONVERSATIONS.filter((conversation) =>
      (conversation.channels ?? CHANNELS).includes(channel),
    ).length;
    console.log(
      `bot conversations · ${channel}: ${covered}/${total} shared conversations`,
    );
  }
});
