import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  issueEmailOtp,
  issuePhoneOtp,
  verifyEmailOtp,
  verifyPhoneOtp,
} from "../src/server/db";
import { resetRateLimitClient } from "@/server/rate-limit";

/**
 * HIGH-05 (#312): OTP hashes are compared with crypto.timingSafeEqual, not
 * `!==`. Timing cannot be asserted in a unit test, so these cases prove
 * behaviour: a correct code still verifies, a wrong code still fails, and a
 * stored hash of the wrong length fails cleanly instead of throwing.
 * `timingSafeEqual` throws on length mismatch, so the length check matters.
 */
function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

beforeEach(() => {
  resetRateLimitClient();
  clearMemoryStore();
});

function storeRows(key: "phoneVerifications" | "emailVerifications") {
  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: Record<string, Array<{ codeHash: string }>>;
    }
  ).__ragatLiveMemoryDb;
  return store[key];
}

function wrongCode(code: string): string {
  return code === "000000" ? "999999" : "000000";
}

test("phone OTP still verifies with the right code and fails with the wrong one", async () => {
  const { code } = await issuePhoneOtp("9800001010");

  const wrong = await verifyPhoneOtp("9800001010", wrongCode(code));
  assert.equal(wrong.ok, false);
  assert.equal(wrong.reason, "invalid-code");

  const right = await verifyPhoneOtp("9800001010", code);
  assert.equal(right.ok, true);
});

test("email OTP still verifies with the right code and fails with the wrong one", async () => {
  const { code } = await issueEmailOtp("sita@example.com");

  const wrong = await verifyEmailOtp("sita@example.com", wrongCode(code));
  assert.equal(wrong.ok, false);
  assert.equal(wrong.reason, "invalid-code");

  const right = await verifyEmailOtp("sita@example.com", code);
  assert.equal(right.ok, true);
});

test("a phone hash of the wrong length fails cleanly, it does not throw", async () => {
  const { code } = await issuePhoneOtp("9800001011");
  storeRows("phoneVerifications")[0].codeHash = "abcd";

  const result = await verifyPhoneOtp("9800001011", code);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "invalid-code");
});

test("an email hash of the wrong length fails cleanly, it does not throw", async () => {
  const { code } = await issueEmailOtp("gita@example.com");
  storeRows("emailVerifications")[0].codeHash = "";

  const result = await verifyEmailOtp("gita@example.com", code);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "invalid-code");
});
