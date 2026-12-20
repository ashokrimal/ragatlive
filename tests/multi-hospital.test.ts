import assert from "node:assert/strict";
import test from "node:test";

import { validateRequestInput } from "../src/features/requests/service";

test("validateRequestInput joins multiple hospitals", () => {
  const result = validateRequestInput(
    {
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Ignored",
      hospitalNames: ["Bir Hospital", "Teaching Hospital"],
      district: "Kathmandu",
      contactPhone: "9800000799",
    },
    "WEB",
  );
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.hospitalName, "Bir Hospital, Teaching Hospital");
  }
});