import assert from "node:assert/strict";
import { test } from "node:test";

import { clientIp, rateLimit, resetRateLimitClient } from "../src/server/rate-limit";

// These tests act as a deployment behind a trusted proxy.
process.env.TRUST_PROXY = "1";

function request(headers: Record<string, string>): Request {
  return new Request("http://localhost/api/requests", { method: "POST", headers });
}

test("the platform address wins over a caller header", () => {
  const saved = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    assert.equal(
      clientIp(
        request({
          "x-vercel-forwarded-for": "203.0.113.8",
          "x-real-ip": "203.0.113.9",
          "x-forwarded-for": "198.51.100.1",
        }),
      ),
      "203.0.113.8",
    );
  } finally {
    if (saved === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = saved;
  }
  assert.equal(
    clientIp(request({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" })),
    "203.0.113.7",
  );
});

test("a trusted proxy ignores the caller's Vercel header", () => {
  assert.equal(
    clientIp(
      request({
        "x-vercel-forwarded-for": "198.51.100.9",
        "x-real-ip": "203.0.113.60",
      }),
    ),
    "203.0.113.60",
  );
  assert.equal(clientIp(request({ "x-vercel-forwarded-for": "198.51.100.9" })), "unknown");
});

test("only the last x-forwarded-for value is used", () => {
  assert.equal(
    clientIp(request({ "x-forwarded-for": "198.51.100.1, 203.0.113.10" })),
    "203.0.113.10",
  );
  assert.equal(clientIp(request({ "x-forwarded-for": "198.51.100.1" })), "198.51.100.1");
  assert.equal(clientIp(request({})), "unknown");
});

test("a forged first x-forwarded-for value does not create a new bucket", async () => {
  resetRateLimitClient();
  // A fresh prefix keeps this run apart from any shared limiter state.
  const prefix = `forged-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const limit = { limit: 3, windowMs: 60_000 };

  // A proxy appends the address it saw. Each request puts a new forged value
  // first, as a caller can, and keeps the same address last.
  for (let i = 0; i < 4; i++) {
    const ip = clientIp(request({ "x-forwarded-for": `198.51.100.${i}, 203.0.113.20` }));
    const result = await rateLimit(`${prefix}:${ip}`, limit);
    assert.equal(result.allowed, i < 3, `request ${i + 1} used ${ip}`);
  }
});

test("different platform addresses get separate buckets", async () => {
  resetRateLimitClient();
  const prefix = `separate-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const limit = { limit: 1, windowMs: 60_000 };
  const first = clientIp(request({ "x-real-ip": "203.0.113.30" }));
  const second = clientIp(request({ "x-real-ip": "203.0.113.31" }));

  assert.equal((await rateLimit(`${prefix}:${first}`, limit)).allowed, true);
  assert.equal((await rateLimit(`${prefix}:${second}`, limit)).allowed, true);
  assert.equal((await rateLimit(`${prefix}:${first}`, limit)).allowed, false);
});

test("a direct deployment ignores the caller address headers", async () => {
  const saved = process.env.TRUST_PROXY;
  delete process.env.TRUST_PROXY;
  try {
    resetRateLimitClient();
    const prefix = `direct-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const limit = { limit: 1, windowMs: 60_000 };
    const first = clientIp(request({ "x-real-ip": "203.0.113.50" }));
    const second = clientIp(request({ "x-real-ip": "203.0.113.51" }));

    assert.equal(first, "unknown");
    assert.equal(second, "unknown");
    assert.equal((await rateLimit(`${prefix}:${first}`, limit)).allowed, true);
    assert.equal((await rateLimit(`${prefix}:${second}`, limit)).allowed, false);
  } finally {
    if (saved === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = saved;
  }
});
