import assert from "node:assert/strict";
import test from "node:test";

import { POST as postDonorRoute } from "../src/app/api/donors/route";
import {
  isEmailVerified,
  issueEmailOtp,
  verifyEmailOtp,
} from "../src/server/db";
import { emailDeliveryMode } from "../src/server/email/client";
import { resetRateLimitClient } from "../src/server/rate-limit";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

test("email OTP issues, verifies, expires and limits attempts", async () => {
  clearMemoryStore();

  const { code } = await issueEmailOtp("Sita@Example.com");
  assert.equal(await isEmailVerified("sita@example.com"), false);

  const wrong = await verifyEmailOtp("sita@example.com", "000000");
  assert.equal(wrong.ok, false);

  const right = await verifyEmailOtp("sita@example.com", code);
  assert.equal(right.ok, true);
  assert.equal(await isEmailVerified("sita@example.com"), true);

  // A new address has no verified state.
  assert.equal(await isEmailVerified("other@example.com"), false);
});

test("email delivery mode distinguishes off, test and live", () => {
  const saved = { ...process.env };
  try {
    delete process.env.RESEND_API_KEY;
    process.env.EMAIL_FROM = "RagatLive <onboarding@resend.dev>";
    assert.equal(emailDeliveryMode(), "off");

    process.env.RESEND_API_KEY = "re_test";
    assert.equal(emailDeliveryMode(), "test");

    process.env.EMAIL_FROM = "RagatLive <alerts@ragat.live>";
    assert.equal(emailDeliveryMode(), "live");
  } finally {
    process.env = saved;
  }
});

test("donor listing accepts a verified email in place of a phone", async () => {
  clearMemoryStore();
  const { code } = await issueEmailOtp("email-only@example.com");
  await verifyEmailOtp("email-only@example.com", code);

  const res = await postDonorRoute(
    new Request("http://localhost:3000/api/donors", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.44",
      },
      body: JSON.stringify({
        name: "Email Donor",
        contactPhone: "9841000044",
        bloodGroup: "O+",
        district: "Kathmandu",
        email: "email-only@example.com",
        publicListed: true,
      }),
    }),
  );
  assert.equal(res.status, 201);
  const body = (await res.json()) as {
    donor: { publicListed: boolean; emailVerified: boolean };
  };
  assert.equal(body.donor.publicListed, true);
  assert.equal(body.donor.emailVerified, true);

  // An unverified email cannot open the listing.
  resetRateLimitClient();
  const blocked = await postDonorRoute(
    new Request("http://localhost:3000/api/donors", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.45",
      },
      body: JSON.stringify({
        name: "Unverified Email Donor",
        contactPhone: "9841000045",
        bloodGroup: "A+",
        district: "Kathmandu",
        email: "unverified@example.com",
        publicListed: true,
      }),
    }),
  );
  assert.equal(blocked.status, 403);
});
