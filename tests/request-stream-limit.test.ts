import assert from "node:assert/strict";
import test from "node:test";

import { GET } from "../src/app/api/requests/[code]/stream/route";
import { createBloodRequest } from "../src/features/requests/service";
import { resetRateLimitClient } from "../src/server/rate-limit";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

async function openStream(code: string, ip: string) {
  return GET(
    new Request(`http://localhost:3000/api/requests/${code}/stream`, {
      headers: { "x-forwarded-for": ip },
    }),
    { params: Promise.resolve({ code }) },
  );
}

async function readFirstChunk(body: ReadableStream<Uint8Array>): Promise<string> {
  const reader = body.getReader();
  try {
    const { value } = await reader.read();
    return new TextDecoder().decode(value ?? new Uint8Array());
  } finally {
    await reader.cancel();
  }
}

test("stream opens are rate-limited per IP and return 429 after the cap", async () => {
  clearMemoryStore();
  const outcome = await createBloodRequest(
    {
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Bir Hospital",
      city: "Kathmandu",
      district: "Kathmandu",
      contactPhone: "+9779800002001",
    },
    { channel: "WEB", origin: "https://ragat.live", ip: "203.0.113.201" },
  );
  assert.equal(outcome.ok, true);
  if (!outcome.ok) throw new Error("request was not created");
  const code = outcome.request.shortCode;

  const statuses: number[] = [];
  let lastBody = "";
  for (let i = 0; i < 12; i += 1) {
    const res = await openStream(code, "203.0.113.202");
    statuses.push(res.status);
    if (res.body) {
      lastBody = await readFirstChunk(res.body);
    } else {
      lastBody = await res.text();
    }
  }

  assert.ok(
    statuses.slice(0, 10).every((s) => s === 200),
    `first 10 opens should pass, got ${statuses.join(",")}`,
  );
  assert.ok(
    statuses.slice(10).every((s) => s === 429),
    `opens past the cap should be 429, got ${statuses.join(",")}`,
  );
  assert.match(lastBody, /Too many streams/);
});

test("stream error text never leaks raw error details", async () => {
  clearMemoryStore();
  const NOT_FOUND = "ZZZZZZ";

  const res = await openStream(NOT_FOUND, "203.0.113.203");
  assert.equal(res.status, 200);
  assert.ok(res.body);
  const text = await readFirstChunk(res.body);
  assert.match(text, /Request not found\./);
});

test("the first stream event carries the public request without contact data", async () => {
  clearMemoryStore();
  const outcome = await createBloodRequest(
    {
      bloodGroup: "A+",
      unitsNeeded: 2,
      urgency: "URGENT",
      hospitalName: "Patan Hospital",
      city: "Lalitpur",
      district: "Lalitpur",
      contactPhone: "+9779800002002",
    },
    { channel: "WEB", origin: "https://ragat.live", ip: "203.0.113.204" },
  );
  assert.equal(outcome.ok, true);
  if (!outcome.ok) throw new Error("request was not created");
  const code = outcome.request.shortCode;

  const res = await openStream(code, "203.0.113.205");
  assert.equal(res.status, 200);
  assert.ok(res.body);
  const text = await readFirstChunk(res.body);
  assert.match(text, /event: update/);
  assert.doesNotMatch(text, /9800002002/);
});
