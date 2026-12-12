import assert from "node:assert/strict";
import test from "node:test";

import { bearerMatches, checkCronAuth } from "@/server/auth/cron";

function request(authorization?: string): Request {
  return new Request("https://ragat.live/api/cron/expire", {
    headers: authorization ? { authorization } : {},
  });
}

test("cron auth fails closed without a configured secret", () => {
  const result = checkCronAuth(request("Bearer anything"), {});
  assert.equal(result.ok, false);
  assert.equal(result.ok === false && result.status, 503);
});

test("cron auth rejects a wrong or missing bearer token", () => {
  const env = { CRON_SECRET: "s3cret" };
  assert.deepEqual(checkCronAuth(request(), env), {
    ok: false,
    status: 401,
    error: "Unauthorized.",
  });
  assert.equal(checkCronAuth(request("Bearer wrong"), env).ok, false);
  assert.equal(checkCronAuth(request("s3cret"), env).ok, false);
});

test("cron auth accepts the configured bearer token", () => {
  const env = { CRON_SECRET: "s3cret" };
  assert.deepEqual(checkCronAuth(request("Bearer s3cret"), env), { ok: true });
});

test("bearer comparison is exact and whitespace-trimmed", () => {
  assert.equal(bearerMatches("Bearer  s3cret ", "s3cret"), true);
  assert.equal(bearerMatches("Bearer s3cret", " s3cret "), true);
  assert.equal(bearerMatches("Bearer S3CRET", "s3cret"), false);
  assert.equal(bearerMatches(null, "s3cret"), false);
  assert.equal(bearerMatches("Bearer s3cret", ""), false);
});

test("a wrong secret of the wrong length is rejected", () => {
  assert.equal(bearerMatches("Bearer s3cret", "s3cret-and-more"), false);
  assert.equal(bearerMatches("Bearer s3cret-and-more", "s3cret"), false);
  assert.equal(bearerMatches("Bearer ", "s3cret"), false);
  assert.equal(bearerMatches("Bearer s3cret", "s3cre"), false);
});
