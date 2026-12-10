import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";

import {
  discordPublicKey,
  timestampIsFresh,
  verifyDiscordSignature,
} from "../src/features/discord/verify";
import { discordSenderId, handleDiscordInteraction } from "../src/features/discord/interactions";
import { getDonorByDiscordId, registerDonor } from "../src/server/db";
import { POST as discordWebhook } from "../src/app/api/webhooks/discord/route";

function rawPublicKey(key: KeyObject): string {
  const der = key.export({ format: "der", type: "spki" });
  return der.subarray(der.length - 32).toString("hex");
}

test("a valid Discord signature is accepted", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const body = JSON.stringify({ id: "1", type: 1 });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = sign(null, Buffer.from(`${timestamp}${body}`), privateKey).toString("hex");

  assert.equal(
    verifyDiscordSignature(body, signature, timestamp, rawPublicKey(publicKey)),
    true,
  );
  assert.equal(
    verifyDiscordSignature(`${body}x`, signature, timestamp, rawPublicKey(publicKey)),
    false,
  );
  assert.equal(verifyDiscordSignature(body, null, timestamp, rawPublicKey(publicKey)), false);
});

test("a missing or malformed public key fails closed", () => {
  const body = "{}";
  const timestamp = String(Math.floor(Date.now() / 1000));
  assert.equal(verifyDiscordSignature(body, "00", timestamp, null), false);
  assert.equal(verifyDiscordSignature(body, "00", timestamp, "not-a-key"), false);
  assert.equal(discordPublicKey("abc"), null);
});

test("old timestamps are rejected and current ones accepted", () => {
  const now = Date.now();
  assert.equal(timestampIsFresh(String(Math.floor(now / 1000)), now), true);
  assert.equal(timestampIsFresh(String(Math.floor(now / 1000) - 301), now), false);
  assert.equal(timestampIsFresh("not-a-number", now), false);
  assert.equal(timestampIsFresh(null, now), false);
});

test("Discord ids are namespaced away from phone numbers", () => {
  assert.equal(discordSenderId("123456789"), "dc:123456789");
});

/** Send one signed interaction the way Discord would. */
async function signedInteraction(
  interaction: Record<string, unknown>,
  privateKey: KeyObject,
  signatureOverride?: string,
): Promise<Response> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify(interaction);
  const signature =
    signatureOverride ??
    sign(null, Buffer.from(`${timestamp}${body}`), privateKey).toString("hex");

  return discordWebhook(
    new Request("https://ragatlive.test/api/webhooks/discord", {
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

test("a signed /help interaction returns the help text from the route", async () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const previous = process.env.DISCORD_PUBLIC_KEY;
  process.env.DISCORD_PUBLIC_KEY = rawPublicKey(publicKey);

  try {
    const response = await signedInteraction(
      {
        id: `test-help-${Date.now()}`,
        type: 2,
        data: { name: "help" },
        member: { user: { id: "987654321", username: "test-donor" } },
      },
      privateKey,
    );

    assert.equal(response.status, 200);
    const data = (await response.json()) as {
      type?: number;
      data?: { content?: string };
    };
    assert.equal(data.type, 4);
    assert.match(data.data?.content ?? "", /RagatLive/);
    assert.match(data.data?.content ?? "", /\/need/);

    const rejected = await signedInteraction(
      {
        id: `test-help-bad-${Date.now()}`,
        type: 2,
        data: { name: "help" },
        member: { user: { id: "987654322", username: "test-donor" } },
      },
      privateKey,
      "00".repeat(64),
    );
    assert.equal(rejected.status, 401);
  } finally {
    if (previous === undefined) delete process.env.DISCORD_PUBLIC_KEY;
    else process.env.DISCORD_PUBLIC_KEY = previous;
  }
});

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function interaction(name: string, userId: string, options: Array<{ name: string; value: string | boolean }> = []) {
  return {
    id: `test-${name}-${Date.now()}`,
    type: 2,
    data: { name, options },
    member: { user: { id: userId, username: "linked-donor" } },
  };
}

test("linked Discord donors can pause and resume without a phone number", async () => {
  clearMemoryStore();
  await registerDonor({
    name: "Linked Donor",
    bloodGroup: "O+",
    phone: "+9779800000901",
    city: "Kathmandu",
    district: "Kathmandu",
    discordUserId: "discord-linked-1",
    phoneVerified: true,
  });

  const paused = await handleDiscordInteraction(
    interaction("pause", "discord-linked-1") as any,
    "https://ragatlive.test",
  );
  assert.match(paused, /Matching paused/);

  const linked = await getDonorByDiscordId("discord-linked-1");
  assert.equal(linked?.isAvailable, false);

  const resumed = await handleDiscordInteraction(
    interaction("available", "discord-linked-1") as any,
    "https://ragatlive.test",
  );
  assert.match(resumed, /available for matching again/);
  const resumedDonor = await getDonorByDiscordId("discord-linked-1");
  assert.equal(resumedDonor?.isAvailable, true);
});

test("linked Discord donors can record a donation without a phone number", async () => {
  clearMemoryStore();
  await registerDonor({
    name: "Linked Donor",
    bloodGroup: "A+",
    phone: "+9779800000902",
    city: "Pokhara",
    district: "Kaski",
    discordUserId: "discord-linked-2",
  });

  const result = await handleDiscordInteraction(
    interaction("donated", "discord-linked-2") as any,
    "https://ragatlive.test",
  );
  assert.match(result, /90-day cooldown/);

  const donor = await getDonorByDiscordId("discord-linked-2");
  assert.equal(donor?.donationCount, 1);
  assert.ok(donor?.lastDonatedAt);
});

test("linked Discord donors can toggle directory visibility without a phone number", async () => {
  clearMemoryStore();
  await registerDonor({
    name: "Linked Donor",
    bloodGroup: "B+",
    phone: "+9779800000903",
    city: "Butwal",
    district: "Rupandehi",
    discordUserId: "discord-linked-3",
    phoneVerified: true,
  });

  const hidden = await handleDiscordInteraction(
    interaction("public", "discord-linked-3", [{ name: "state", value: "off" }]) as any,
    "https://ragatlive.test",
  );
  assert.match(hidden, /hidden from the donor directory/);

  const shown = await handleDiscordInteraction(
    interaction("public", "discord-linked-3", [{ name: "state", value: "on" }]) as any,
    "https://ragatlive.test",
  );
  assert.match(shown, /public donor directory/);

  const donor = await getDonorByDiscordId("discord-linked-3");
  assert.equal(donor?.publicListed, true);
});

test("unlinked Discord donor commands ask for registration", async () => {
  clearMemoryStore();
  const result = await handleDiscordInteraction(
    interaction("available", "discord-unlinked") as any,
    "https://ragatlive.test",
  );
  assert.match(result, /register first with `\/donor`/);
});
