import assert from "node:assert/strict";
import test from "node:test";

import { createRequest, listRequestStatusChanges, setRequestStatus } from "../src/server/db";

test("setRequestStatus records an audit entry", async () => {
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000799",
  });

  const updated = await setRequestStatus(request.shortCode, "CANCELLED", "admin@example.com");
  assert.ok(updated);

  const entries = await listRequestStatusChanges(request.shortCode);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].fromStatus, "ACTIVE");
  assert.equal(entries[0].toStatus, "CANCELLED");
  assert.equal(entries[0].actor, "admin@example.com");
});