import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { logMessage } from "../src/server/db";
import { resetRateLimitClient } from "@/server/rate-limit";
import { redactLogBody } from "@/server/redact";
import { RETENTION_DAYS } from "@/server/retention";

/**
 * HIGH-04 (#310): bot message bodies are stored for debugging only. Free-text
 * messages often contain a phone number or email typed by hand, so those must
 * never reach message_logs, and the log is kept for 7 days, not 30.
 */
function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

beforeEach(() => {
  resetRateLimitClient();
  clearMemoryStore();
});

function storedBodies(): string[] {
  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: { messages: Array<{ body: string }> };
    }
  ).__ragatLiveMemoryDb;
  return store.messages.map((m) => m.body);
}

test("a phone number typed in free text is redacted before storage", async () => {
  await logMessage("9779800001010", "IN", "call me on 98000 01010 please");

  const bodies = storedBodies();
  assert.equal(bodies.length, 1);
  assert.equal(bodies[0].includes("98000"), false);
  assert.equal(bodies[0].includes("[redacted]"), true);
});

test("an +977 number with separators is redacted", async () => {
  await logMessage("9779800001010", "IN", "my number is +977-9800010101");

  assert.equal(storedBodies()[0].includes("9800010101"), false);
});

test("an email address is redacted before storage", async () => {
  await logMessage("9779800001010", "IN", "write to sita.karki@example.com");

  const body = storedBodies()[0];
  assert.equal(body.includes("sita.karki@example.com"), false);
  assert.equal(body.includes("[redacted]"), true);
});

test("short digit runs such as blood counts and dates survive", () => {
  const text = redactLogBody("need 2 units, A+ group, ref 1234");
  assert.equal(text.includes("2 units"), true);
  assert.equal(text.includes("1234"), true);
});

test("message log retention is 7 days", () => {
  assert.equal(RETENTION_DAYS.messageLog, 7);
});
