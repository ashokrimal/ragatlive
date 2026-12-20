import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";

import { registerDonor, getDonorByPhone } from "../src/server/db";
import { memResetStore } from "../src/server/db/memory";
import {
  handleResendWebhookEvent,
  verifyResendWebhook,
} from "../src/server/email/webhook";
import { emailAlertConfig, emailDeliveryMode } from "../src/server/email/client";

const SECRET_BYTES = crypto.randomBytes(24);
const SECRET = `whsec_${SECRET_BYTES.toString("base64")}`;

function signedHeaders(id: string, timestamp: string, payload: string) {
  const expected = crypto
    .createHmac("sha256", SECRET_BYTES)
    .update(`${id}.${timestamp}.${payload}`)
    .digest("base64");
  return { id, timestamp, signature: `v1,${expected}` };
}

test("resend webhook signature is verified and old timestamps are rejected", () => {
  const payload = JSON.stringify({ type: "email.bounced" });
  const now = String(Math.floor(Date.now() / 1000));
  const good = signedHeaders("msg_1", now, payload);
  assert.equal(verifyResendWebhook(payload, good, SECRET), true);
  assert.equal(
    verifyResendWebhook(payload, { ...good, signature: "v1,bad" }, SECRET),
    false,
  );
  const old = String(Math.floor(Date.now() / 1000) - 600);
  assert.equal(
    verifyResendWebhook(payload, signedHeaders("msg_1", old, payload), SECRET),
    false,
  );
});

test("hard bounce turns email off for the donor address", async () => {
  memResetStore();
  const donor = await registerDonor({
    name: "Bounce Donor",
    bloodGroup: "O+",
    phone: "+9779800000888",
    city: "Kathmandu",
    district: "Kathmandu",
    email: "bounce@example.com",
    emailOptIn: true,
  });
  assert.equal(donor.emailOptIn, true);

  const result = await handleResendWebhookEvent({
    type: "email.bounced",
    data: { to: ["bounce@example.com"], bounce_type: "hard" },
  });
  assert.equal(result.handled, true);
  assert.equal(result.suppressed, 1);

  const updated = await getDonorByPhone(donor.phone);
  assert.equal(updated?.emailOptIn, false);
});

test("soft bounce does not turn email off", async () => {
  memResetStore();
  const donor = await registerDonor({
    name: "Soft Donor",
    bloodGroup: "O+",
    phone: "+9779800000889",
    city: "Kathmandu",
    district: "Kathmandu",
    email: "soft@example.com",
    emailOptIn: true,
  });
  const result = await handleResendWebhookEvent({
    type: "email.bounced",
    data: { to: ["soft@example.com"], bounce_type: "soft" },
  });
  assert.equal(result.handled, false);
  const updated = await getDonorByPhone(donor.phone);
  assert.equal(updated?.emailOptIn, true);
});

test("email test recipient puts delivery in test mode", () => {
  const previousKey = process.env.RESEND_API_KEY;
  const previousFrom = process.env.EMAIL_FROM;
  const previousTest = process.env.EMAIL_TEST_RECIPIENT;
  process.env.RESEND_API_KEY = "re_test";
  process.env.EMAIL_FROM = "alerts@ragatlive.example";
  process.env.EMAIL_TEST_RECIPIENT = "owner@example.com";
  try {
    assert.equal(emailAlertConfig().testRecipient, "owner@example.com");
    assert.equal(emailDeliveryMode(), "test");
  } finally {
    if (previousKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previousKey;
    if (previousFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = previousFrom;
    if (previousTest === undefined) delete process.env.EMAIL_TEST_RECIPIENT;
    else process.env.EMAIL_TEST_RECIPIENT = previousTest;
  }
});
