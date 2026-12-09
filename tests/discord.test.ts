import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";

import {
  discordPublicKey,
  timestampIsFresh,
  verifyDiscordSignature,
} from "../src/features/discord/verify";
import { discordSenderId } from "../src/features/discord/interactions";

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
