import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { createBloodRequest } from "../src/features/requests/service";
import { resetRateLimitClient } from "@/server/rate-limit";

beforeEach(() => {
  resetRateLimitClient();
});

function input(overrides: Record<string, unknown> = {}) {
  return {
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Bir Hospital",
    district: "Kathmandu",
    contactPhone: "9800000099",
    ...overrides,
  };
}

test("a phone's third request in a window is flagged as an anomaly", async () => {
  const phone = "9800000099";
  const places = [
    { district: "Kathmandu", hospitalName: "Bir Hospital" },
    { district: "Lalitpur", hospitalName: "Patan Hospital" },
    { district: "Kaski", hospitalName: "Pokhara Regional Hospital" },
  ];

  for (let i = 0; i < places.length; i += 1) {
    const outcome = await createBloodRequest(
      input({ ...places[i], contactPhone: phone }),
      { channel: "WEB", origin: "https://ragatlive.test", ip: "203.0.113.9" },
    );
    assert.equal(outcome.ok, true);
    if (!outcome.ok) return;
    if (i < 2) {
      assert.equal(outcome.request.anomalyFlag, false);
    } else {
      assert.equal(outcome.request.anomalyFlag, true);
    }
  }
});