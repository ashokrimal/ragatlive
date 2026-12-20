import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  OFFLINE_REQUEST_TTL_MS,
  enqueueOfflineRequest,
  flushOfflineRequestQueue,
  loadOfflineQueue,
  removeOfflineRequestsByPayload,
  saveOfflineQueue,
} from "../src/shared/offline-board";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function fakeResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

async function read(...parts: string[]) {
  return readFile(path.join(process.cwd(), ...parts), "utf8");
}

test("offline queue deduplicates identical payloads and removes by payload", () => {
  const storage = memoryStorage();
  enqueueOfflineRequest({ bloodGroup: "A+", contactPhone: "9800000001" }, storage);
  enqueueOfflineRequest({ bloodGroup: "A+", contactPhone: "9800000001" }, storage);
  enqueueOfflineRequest({ bloodGroup: "O-", contactPhone: "9800000002" }, storage);

  assert.equal(loadOfflineQueue(storage).length, 2);

  const remaining = removeOfflineRequestsByPayload(
    { bloodGroup: "A+", contactPhone: "9800000001" },
    storage,
  );
  assert.deepEqual(
    remaining.map((item) => item.payload.bloodGroup),
    ["O-"],
  );
  assert.equal(loadOfflineQueue(storage).length, 1);
});

test("flush sends queued requests once and keeps their close tokens", async () => {
  const storage = memoryStorage();
  enqueueOfflineRequest({ bloodGroup: "A+" }, storage);
  enqueueOfflineRequest({ bloodGroup: "B+" }, storage);

  let calls = 0;
  const fetchImpl = (async (_url: string, init?: RequestInit) => {
    calls += 1;
    const payload = JSON.parse(String(init?.body)) as { bloodGroup: string };
    return fakeResponse(200, {
      request: {
        shortCode: payload.bloodGroup === "A+" ? "A11111" : "B22222",
      },
      closeToken: `token-${payload.bloodGroup}`,
    });
  }) as unknown as typeof fetch;

  const result = await flushOfflineRequestQueue({ storage, fetchImpl });
  assert.equal(calls, 2);
  assert.deepEqual(
    result.sent.map((item) => item.shortCode),
    ["A11111", "B22222"],
  );
  assert.deepEqual(
    result.sent.map((item) => item.closeToken),
    ["token-A+", "token-B+"],
  );
  assert.equal(result.rejected.length, 0);
  assert.equal(result.remaining, 0);
  assert.equal(loadOfflineQueue(storage).length, 0);

  const second = await flushOfflineRequestQueue({ storage, fetchImpl });
  assert.equal(calls, 2);
  assert.equal(second.sent.length, 0);
});

test("network, rate-limit and server failures stay queued for retry", async () => {
  const storage = memoryStorage();
  enqueueOfflineRequest({ bloodGroup: "O+" }, storage);

  let mode: "network" | "429" | "503" | "ok" = "network";
  const fetchImpl = (async () => {
    if (mode === "network") throw new Error("offline");
    if (mode === "429") return fakeResponse(429, { error: "Slow down" });
    if (mode === "503") return fakeResponse(503, { error: "Server error" });
    return fakeResponse(200, {
      request: { shortCode: "C33333" },
      closeToken: "token-c",
    });
  }) as unknown as typeof fetch;

  let result = await flushOfflineRequestQueue({ storage, fetchImpl });
  assert.equal(result.remaining, 1);
  assert.equal(result.sent.length, 0);
  assert.equal(loadOfflineQueue(storage).length, 1);

  mode = "429";
  result = await flushOfflineRequestQueue({ storage, fetchImpl });
  assert.equal(result.remaining, 1);
  assert.equal(result.rejected.length, 0);

  mode = "503";
  result = await flushOfflineRequestQueue({ storage, fetchImpl });
  assert.equal(result.remaining, 1);
  assert.equal(result.rejected.length, 0);

  mode = "ok";
  result = await flushOfflineRequestQueue({ storage, fetchImpl });
  assert.equal(result.remaining, 0);
  assert.equal(result.sent.length, 1);
  assert.equal(result.sent[0]?.shortCode, "C33333");
  assert.equal(loadOfflineQueue(storage).length, 0);
});

test("expired or invalid queued requests are dropped instead of sent", async () => {
  const storage = memoryStorage();
  const now = Date.now();
  saveOfflineQueue(
    [
      {
        id: "old",
        payload: { bloodGroup: "A+" },
        createdAt: new Date(now - OFFLINE_REQUEST_TTL_MS - 1000).toISOString(),
      },
      {
        id: "invalid",
        payload: { bloodGroup: "B+" },
        createdAt: "not-a-date",
      },
      {
        id: "fresh",
        payload: { bloodGroup: "O+" },
        createdAt: new Date(now - 1000).toISOString(),
      },
    ],
    storage,
  );
  assert.deepEqual(
    loadOfflineQueue(storage, now).map((item) => item.id),
    ["fresh"],
  );

  let calls = 0;
  const fetchImpl = (async (_url: string, init?: RequestInit) => {
    calls += 1;
    const payload = JSON.parse(String(init?.body)) as { bloodGroup: string };
    assert.equal(payload.bloodGroup, "O+");
    return fakeResponse(200, {
      request: { shortCode: "F66666" },
      closeToken: "token-f",
    });
  }) as unknown as typeof fetch;

  const result = await flushOfflineRequestQueue({ storage, fetchImpl, now });
  assert.equal(calls, 1);
  assert.equal(result.expired, 2);
  assert.equal(result.sent.length, 1);
  assert.equal(result.sent[0]?.shortCode, "F66666");
  assert.equal(result.remaining, 0);
  assert.equal(loadOfflineQueue(storage, now).length, 0);
});

test("rejected queued requests are dropped and reported, not retried forever", async () => {
  const storage = memoryStorage();
  enqueueOfflineRequest({ bloodGroup: "A+" }, storage);
  enqueueOfflineRequest({ bloodGroup: "B+" }, storage);

  let calls = 0;
  const fetchImpl = (async () => {
    calls += 1;
    if (calls === 1) {
      return fakeResponse(400, { error: "Invalid phone number." });
    }
    return fakeResponse(200, {
      request: { shortCode: "D44444" },
      closeToken: "token-d",
    });
  }) as unknown as typeof fetch;

  const result = await flushOfflineRequestQueue({ storage, fetchImpl });
  assert.equal(calls, 2);
  assert.deepEqual(result.rejected, [
    { id: result.rejected[0]?.id, status: 400, error: "Invalid phone number." },
  ]);
  assert.equal(result.sent.length, 1);
  assert.equal(result.sent[0]?.shortCode, "D44444");
  assert.equal(result.remaining, 0);
  assert.equal(loadOfflineQueue(storage).length, 0);

  const second = await flushOfflineRequestQueue({ storage, fetchImpl });
  assert.equal(calls, 2);
  assert.equal(second.sent.length, 0);
  assert.equal(second.rejected.length, 0);
});

test("concurrent flush calls share one send", async () => {
  const storage = memoryStorage();
  enqueueOfflineRequest({ bloodGroup: "AB+" }, storage);

  let calls = 0;
  let resolveFetch!: (response: Response) => void;
  const fetchImpl = (() => {
    calls += 1;
    return new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
  }) as unknown as typeof fetch;

  const first = flushOfflineRequestQueue({ storage, fetchImpl });
  const second = flushOfflineRequestQueue({ storage, fetchImpl });
  assert.equal(calls, 1);

  resolveFetch(
    fakeResponse(200, {
      request: { shortCode: "E55555" },
      closeToken: "token-e",
    }),
  );
  const [firstResult, secondResult] = await Promise.all([first, second]);
  assert.equal(calls, 1);
  assert.equal(firstResult.sent.length, 1);
  assert.equal(secondResult.sent.length, 1);
  assert.equal(loadOfflineQueue(storage).length, 0);
});

test("offline retry is mounted globally and request form uses the shared helper", async () => {
  const layout = await read("src/app/layout.tsx");
  assert.match(layout, /OfflineRequestSync/);

  const form = await read("src/components/RequestForm.tsx");
  assert.match(form, /flushOfflineRequestQueue/);
  assert.match(form, /removeOfflineRequestsByPayload/);
  assert.doesNotMatch(form, /saveOfflineQueue/);

  const sync = await read("src/components/OfflineRequestSync.tsx");
  assert.match(sync, /addEventListener\("online"/);
  assert.match(sync, /addEventListener\(OFFLINE_QUEUE_EVENT/);
  assert.match(sync, /posterStatusPath/);
  assert.match(sync, /savePosterToken/);
  assert.match(sync, /clearFormDraft/);

  for (const locale of ["en", "ne"]) {
    const source = await read(`src/shared/i18n/locales/${locale}.ts`);
    for (const key of [
      "offlineQueuedPending:",
      "offlineQueuedPendingOne:",
      "offlineQueuedSending:",
      "offlineQueuedSent:",
      "offlineQueuedNotSent:",
      "offlineQueuedRejected:",
      "offlineQueuedExpired:",
      "offlineQueuedView:",
      "offlineQueuedDismiss:",
    ]) {
      assert.ok(source.includes(key), `${locale} is missing ${key}`);
    }
  }
});
