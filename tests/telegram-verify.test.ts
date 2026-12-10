import assert from "node:assert/strict";
import { test } from "node:test";

import {
  attachTelegramVerification,
  completeTelegramVerification,
  markPhoneVerifiedFromChannel,
  isPhoneVerified,
  pendingTelegramVerificationForChat,
  startTelegramVerification,
  telegramVerificationStatus,
} from "../src/server/db";
import { normalizePhone } from "../src/shared/utils";

const phone = (raw: string) => normalizePhone(raw) || raw;

test("a Telegram link binds to one chat and completes once", async () => {
  const raw = "9812345671";
  const { token } = await startTelegramVerification(raw);
  assert.equal(token.length >= 16, true);

  assert.equal(await attachTelegramVerification("not-a-token", 41001), false);
  assert.equal(await attachTelegramVerification(token, 41001), true);

  const pending = await pendingTelegramVerificationForChat(41001);
  assert.equal(pending?.phone, phone(raw));

  assert.equal(await completeTelegramVerification(pending!.id), true);
  assert.equal(await completeTelegramVerification(pending!.id), false);

  // A used link cannot be opened again.
  assert.equal(await attachTelegramVerification(token, 41002), false);

  const status = await telegramVerificationStatus(token);
  assert.deepEqual(status, { verified: true, expired: false });
});

test("a chat with no pending link has nothing to complete", async () => {
  assert.equal(await pendingTelegramVerificationForChat(41999), null);
});

test("a Telegram confirmation unlocks the shared phone check", async () => {
  const raw = "9812345672";
  assert.equal(await isPhoneVerified(raw), false);

  await markPhoneVerifiedFromChannel(raw);
  assert.equal(await isPhoneVerified(raw), true);
});
