import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_ALERT_MAX, alertConfig, buildAlertParams } from "../src/lib/alerts";
import type { BloodRequest } from "../src/lib/types";

const request: BloodRequest = {
  id: "8f0b1f0e-0000-4000-8000-000000000001",
  shortCode: "R482",
  bloodGroup: "O+",
  unitsNeeded: 2,
  urgency: "CRITICAL",
  patientName: null,
  hospitalName: "Lumbini Provincial Hospital",
  city: "Butwal",
  district: "Rupandehi",
  contactPhone: "+9779800000001",
  requesterWaId: "+9779800000001",
  status: "ACTIVE",
  source: "WEB",
  notes: null,
  createdAt: new Date().toISOString(),
  fulfilledAt: null,
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
};

test("alert template params follow the documented order", () => {
  const params = buildAlertParams(request, "https://ragat.live");
  assert.deepEqual(params, [
    "O+",
    "2 units",
    "Lumbini Provincial Hospital, Butwal",
    "https://ragat.live/r/R482",
  ]);
});

test("a single unit is not pluralised", () => {
  const params = buildAlertParams({ ...request, unitsNeeded: 1 }, "https://x.test");
  assert.equal(params[1], "1 unit");
});

test("alerts are off without a template, even with credentials", () => {
  const saved = { ...process.env };
  delete process.env.WHATSAPP_ALERT_TEMPLATE;
  process.env.WHATSAPP_ACCESS_TOKEN = "token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "123";
  try {
    assert.equal(alertConfig().configured, false);
  } finally {
    process.env = saved;
  }
});

test("alerts are off with a template but no credentials", () => {
  const saved = { ...process.env };
  process.env.WHATSAPP_ALERT_TEMPLATE = "blood_request";
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  try {
    assert.equal(alertConfig().configured, false);
  } finally {
    process.env = saved;
  }
});

test("alerts are on with both a template and credentials", () => {
  const saved = { ...process.env };
  process.env.WHATSAPP_ALERT_TEMPLATE = "blood_request";
  process.env.WHATSAPP_ACCESS_TOKEN = "token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "123";
  try {
    const config = alertConfig();
    assert.equal(config.configured, true);
    assert.equal(config.template, "blood_request");
    assert.equal(config.maxPerRequest, DEFAULT_ALERT_MAX);
  } finally {
    process.env = saved;
  }
});
