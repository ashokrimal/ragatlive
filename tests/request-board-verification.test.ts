import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  createRequest,
  listRequests,
  markRequestPhoneVerified,
} from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the board shows an unverified-phone badge", async () => {
  const card = await read("src/components/RequestCard.tsx");
  const view = await read("src/components/RequestStatusView.tsx");
  assert.match(card, /t\.common\.phoneUnverified/);
  assert.match(view, /t\.common\.phoneUnverified/);
  assert.match(card, /t\.common\.phoneVerified/);
});

test("verified requests sort above unverified ones", async () => {
  clearMemoryStore();
  const verified = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000801",
  });
  const unverified = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000802",
  });

  await markRequestPhoneVerified(verified.shortCode);

  const page = await listRequests({ status: "active", limit: 10, offset: 0 });
  assert.equal(page.requests[0]?.shortCode, verified.shortCode);
  assert.notEqual(page.requests[0]?.shortCode, unverified.shortCode);
});