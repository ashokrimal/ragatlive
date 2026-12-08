import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  issuePhoneOtp,
  isPhoneVerified,
  verifyPhoneOtp,
} from "../src/server/db";
import { createBloodRequest } from "../src/features/requests/service";
import { resetRateLimitClient } from "@/server/rate-limit";

beforeEach(() => {
  resetRateLimitClient();
});

test("a fresh number is not verified", async () => {
  assert.equal(await isPhoneVerified("9800000090"), false);
});

test("issuing an OTP does not verify the number", async () => {
  const { code, expiresAt } = await issuePhoneOtp("9800000091");
  assert.match(code, /^\d{6}$/);
  assert.ok(expiresAt);
  assert.equal(await isPhoneVerified("9800000091"), false);
});

test("a correct code verifies the number", async () => {
  const { code } = await issuePhoneOtp("9800000092");
  const result = await verifyPhoneOtp("9800000092", code);
  assert.equal(result.ok, true);
  assert.equal(await isPhoneVerified("9800000092"), true);
});

test("a wrong code does not verify", async () => {
  await issuePhoneOtp("9800000093");
  const result = await verifyPhoneOtp("9800000093", "000000");
  assert.equal(result.ok, false);
  assert.equal(await isPhoneVerified("9800000093"), false);
});

test("verification is per-number", async () => {
  const { code } = await issuePhoneOtp("9800000094");
  const result = await verifyPhoneOtp("9800000095", code);
  assert.equal(result.ok, false);
  assert.equal(await isPhoneVerified("9800000094"), false);
});

test("a request from a verified number is stamped verified", async () => {
  const phone = "9800000096";
  const normalized = "+977980000096";
  const { code } = await issuePhoneOtp(phone);
  await verifyPhoneOtp(phone, code);

  const outcome = await createBloodRequest(
    {
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Some Hospital",
      district: "Kathmandu",
      contactPhone: phone,
    },
    { channel: "WEB", origin: "https://ragatlive.test", ip: "203.0.113.9" },
  );

  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.request.phoneVerified, true);
});

test("a request from an unverified number is not stamped verified", async () => {
  const outcome = await createBloodRequest(
    {
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Some Hospital",
      district: "Kathmandu",
      contactPhone: "9800000097",
    },
    { channel: "WEB", origin: "https://ragatlive.test", ip: "203.0.113.9" },
  );

  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.request.phoneVerified, false);
});
