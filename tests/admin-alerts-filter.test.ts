import assert from "node:assert/strict";
import test from "node:test";
import {
  UNKNOWN_ERROR_KEY,
  extractAlertErrorTypes,
  filterAlertsByError,
  normalizeAlertError,
  type AdminFailedAlertItem,
} from "../src/lib/admin-alerts-filter";

const sampleAlerts: AdminFailedAlertItem[] = [
  {
    requestId: "1",
    shortCode: "R101",
    requestStatus: "ACTIVE",
    errorMessage: "131026 Message undeliverable",
    deliveryStatus: "failed",
    createdAt: "2026-12-07T01:00:00.000Z",
  },
  {
    requestId: "2",
    shortCode: "R102",
    requestStatus: "ACTIVE",
    errorMessage: "WhatsApp Cloud API rejected the message",
    deliveryStatus: null,
    createdAt: "2026-12-07T02:00:00.000Z",
  },
  {
    requestId: "3",
    shortCode: "R103",
    requestStatus: "EXPIRED",
    errorMessage: "131026 Message undeliverable",
    deliveryStatus: "failed",
    createdAt: "2026-12-07T03:00:00.000Z",
  },
  {
    requestId: "4",
    shortCode: "R104",
    requestStatus: "ACTIVE",
    errorMessage: null,
    deliveryStatus: "failed",
    createdAt: "2026-12-07T04:00:00.000Z",
  },
];

test("normalizeAlertError prefers deliveryError and trims whitespace", () => {
  assert.equal(
    normalizeAlertError(" 131026 Message undeliverable ", "fallback"),
    "131026 Message undeliverable",
  );
  assert.equal(normalizeAlertError(null, "  API timeout "), "API timeout");
  assert.equal(normalizeAlertError("   ", null), null);
});

test("extractAlertErrorTypes sorts distinct error types by frequency descending", () => {
  const options = extractAlertErrorTypes(sampleAlerts);
  assert.deepEqual(options, [
    {
      value: "131026 Message undeliverable",
      label: "131026 Message undeliverable",
      count: 2,
    },
    {
      value: UNKNOWN_ERROR_KEY,
      label: "No error message recorded",
      count: 1,
    },
    {
      value: "WhatsApp Cloud API rejected the message",
      label: "WhatsApp Cloud API rejected the message",
      count: 1,
    },
  ]);
});

test("filterAlertsByError filters by ALL, specific error message, and unknown errors", () => {
  assert.equal(filterAlertsByError(sampleAlerts, "ALL").length, 4);
  assert.deepEqual(
    filterAlertsByError(sampleAlerts, "131026 Message undeliverable").map(
      (a) => a.shortCode,
    ),
    ["R101", "R103"],
  );
  assert.deepEqual(
    filterAlertsByError(sampleAlerts, UNKNOWN_ERROR_KEY).map((a) => a.shortCode),
    ["R104"],
  );
});
