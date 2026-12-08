import assert from "node:assert/strict";
import { test } from "node:test";
import { deliveryFromStatus } from "../src/features/whatsapp/status";

const NOW = Date.parse("2026-12-07T08:00:00.000Z");

test("a delivered callback becomes an update with Meta's event time", () => {
  const update = deliveryFromStatus(
    { id: "wamid.abc", status: "delivered", timestamp: "1796625000" },
    NOW,
  );

  assert.deepEqual(update, {
    messageId: "wamid.abc",
    status: "delivered",
    error: null,
    occurredAt: new Date(1796625000 * 1000).toISOString(),
  });
});

test("a failed callback keeps the error code and title, never the message text", () => {
  const update = deliveryFromStatus(
    {
      id: "wamid.def",
      status: "failed",
      timestamp: "1796625000",
      errors: [
        {
          code: 131026,
          title: "Message undeliverable",
          // Meta can echo the recipient here; we must never keep this.
          message: "+9779800000001 is not a valid WhatsApp user",
        },
      ],
    },
    NOW,
  );

  assert.ok(update);
  assert.equal(update.error, "131026 Message undeliverable");
  assert.ok(!JSON.stringify(update).includes("9779800000001"));
});

test("the status word is normalised to lowercase", () => {
  const update = deliveryFromStatus(
    { id: "wamid.ghi", status: "READ", timestamp: "1796625000" },
    NOW,
  );
  assert.equal(update?.status, "read");
});

test("a missing timestamp falls back to the current time", () => {
  const update = deliveryFromStatus({ id: "wamid.jkl", status: "sent" }, NOW);
  assert.equal(update?.occurredAt, new Date(NOW).toISOString());
});

test("an event without an id or a status is ignored", () => {
  assert.equal(deliveryFromStatus({ status: "delivered" }, NOW), null);
  assert.equal(deliveryFromStatus({ id: "wamid.mno" }, NOW), null);
  assert.equal(deliveryFromStatus({ id: "  ", status: "read" }, NOW), null);
});

test("a failure without errors still records the status", () => {
  const update = deliveryFromStatus(
    { id: "wamid.pqr", status: "failed", timestamp: "1796625000" },
    NOW,
  );
  assert.equal(update?.status, "failed");
  assert.equal(update?.error, null);
});
