import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { requestTrust } from "../src/shared/trust";

test("request trust is fully verified only when both phone and hospital pass", () => {
  assert.deepEqual(
    requestTrust({ phoneVerified: true, hospitalVerified: true }),
    {
      requesterVerified: true,
      hospitalVerified: true,
      trust: "verified",
      isUnverified: false,
    },
  );
});

test("request trust marks partial verification", () => {
  assert.equal(
    requestTrust({ phoneVerified: true, hospitalVerified: false }).trust,
    "partial",
  );
  assert.equal(
    requestTrust({ phoneVerified: false, hospitalVerified: true }).trust,
    "partial",
  );
});

test("request trust marks a request unverified when neither check passes", () => {
  assert.deepEqual(
    requestTrust({
      phoneVerified: false,
      hospitalVerified: false,
    }),
    {
      requesterVerified: false,
      hospitalVerified: false,
      trust: "unverified",
      isUnverified: true,
    },
  );
  assert.equal(requestTrust({}).isUnverified, true);
});

test("request cards and status view use shared trust rules and mark unverified requests", async () => {
  const read = (relativePath: string) =>
    readFile(path.join(process.cwd(), relativePath), "utf8");

  const card = await read("src/components/RequestCard.tsx");
  const view = await read("src/components/RequestStatusView.tsx");

  for (const source of [card, view]) {
    assert.match(source, /requestTrust/);
    assert.match(source, /t\.common\.requestUnverified/);
    assert.match(source, /t\.common\.requestUnverifiedHint/);
    assert.match(source, /t\.card\.hospitalListed/);
    assert.match(source, /t\.common\.phoneVerified/);
    assert.match(source, /t\.common\.phoneUnverified/);
  }
});
