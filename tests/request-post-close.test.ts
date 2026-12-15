import assert from "node:assert/strict";
import test from "node:test";

import * as route from "../src/app/api/requests/[code]/route";
import { createRequest, getRequestByCode } from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("the request route has no POST handler, so waId alone cannot close a request", async () => {
  clearMemoryStore();
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "CRITICAL",
    hospitalName: "Manmohan Cardiothoracic Centre",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000001",
    requesterWaId: "+9779800000001",
  });

  assert.equal((route as Record<string, unknown>).POST, undefined);
  assert.equal(typeof route.PATCH, "function");

  const stored = await getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.status, "ACTIVE");
});

test("the bot closes the sender request in-process, not over HTTP", async () => {
  const { handleIncomingMessage } = await import(
    "../src/features/whatsapp/handlers"
  );
  clearMemoryStore();
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "CRITICAL",
    hospitalName: "Manmohan Cardiothoracic Centre",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000002",
    requesterWaId: "+9779800000002",
  });

  const result = await handleIncomingMessage(
    "+9779800000002",
    `done ${request.shortCode}`,
    "https://ragatlive.test",
  );
  assert.match(result.replies.join("\n"), /FULFILLED/);

  const stored = await getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.status, "FULFILLED");
});
