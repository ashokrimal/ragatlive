import assert from "node:assert/strict";
import test from "node:test";

import { PATCH, POST } from "../src/app/api/donors/route";
import { getDonorByPhone } from "../src/server/db";
import {
  DONOR_DEVICE_COOKIE,
  signDonorDeviceToken,
} from "../src/server/donor-device";
import { resetRateLimitClient } from "../src/server/rate-limit";
import { normalizePhone } from "../src/shared/utils";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

async function claimCookie(phone: string) {
  process.env.ALERT_SIGNING_SECRET = "test-api-device-secret";
  const donor = await getDonorByPhone(normalizePhone(phone) ?? phone);
  assert.ok(donor, `no donor for ${phone}`);
  const token = signDonorDeviceToken(donor.id, donor.phone);
  assert.ok(token);
  return `${DONOR_DEVICE_COOKIE}=${token}`;
}

async function createDonor(phone: string, ip: string) {
  const res = await POST(
    new Request("http://localhost:3000/api/donors", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": ip,
      },
      body: JSON.stringify({
        name: "Alert Platform Donor",
        contactPhone: phone,
        bloodGroup: "O+",
        district: "Kathmandu",
      }),
    }),
  );
  assert.equal(res.status, 201);
}

test("PATCH accepts a valid alert platform", async () => {
  clearMemoryStore();
  const phone = "9841000101";
  await createDonor(phone, "198.51.100.101");

  const res = await PATCH(
    new Request("http://localhost:3000/api/donors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.102",
        cookie: await claimCookie(phone),
      },
      body: JSON.stringify({
        contactPhone: phone,
        alertPlatform: "discord",
      }),
    }),
  );

  assert.equal(res.status, 200);
  const body = (await res.json()) as { donor: { alertPlatform: string | null } };
  assert.equal(body.donor.alertPlatform, "DISCORD");
});

test("PATCH treats ALL and null as no preference", async () => {
  clearMemoryStore();
  const phone = "9841000102";
  await createDonor(phone, "198.51.100.103");

  const all = await PATCH(
    new Request("http://localhost:3000/api/donors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.104",
        cookie: await claimCookie(phone),
      },
      body: JSON.stringify({
        contactPhone: phone,
        alertPlatform: "ALL",
      }),
    }),
  );
  assert.equal(all.status, 200);
  const allBody = (await all.json()) as { donor: { alertPlatform: string | null } };
  assert.equal(allBody.donor.alertPlatform, null);

  const empty = await PATCH(
    new Request("http://localhost:3000/api/donors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.105",
        cookie: await claimCookie(phone),
      },
      body: JSON.stringify({
        contactPhone: phone,
        alertPlatform: null,
      }),
    }),
  );
  assert.equal(empty.status, 200);
  const emptyBody = (await empty.json()) as { donor: { alertPlatform: string | null } };
  assert.equal(emptyBody.donor.alertPlatform, null);
});

test("POST rejects SMS opt-in when SMS is not configured", async () => {
  clearMemoryStore();
  const savedEnv = { ...process.env };
  delete process.env.SMS_PROVIDER;
  delete process.env.TWILIO_ACCOUNT_SID;
  delete process.env.TWILIO_AUTH_TOKEN;
  delete process.env.TWILIO_FROM_NUMBER;

  try {
    const res = await POST(
      new Request("http://localhost:3000/api/donors", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "198.51.100.108",
        },
        body: JSON.stringify({
          name: "SMS Donor",
          contactPhone: "9841000104",
          bloodGroup: "O+",
          district: "Kathmandu",
          smsOptIn: true,
        }),
      }),
    );

    assert.equal(res.status, 400);
    const body = (await res.json()) as { field?: string };
    assert.equal(body.field, "smsOptIn");
  } finally {
    process.env = savedEnv;
  }
});

test("PATCH rejects an unknown alert platform", async () => {
  clearMemoryStore();
  const phone = "9841000103";
  await createDonor(phone, "198.51.100.106");

  const res = await PATCH(
    new Request("http://localhost:3000/api/donors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.107",
        cookie: await claimCookie(phone),
      },
      body: JSON.stringify({
        contactPhone: phone,
        alertPlatform: "FOO",
      }),
    }),
  );

  assert.equal(res.status, 400);
  const body = (await res.json()) as { field?: string };
  assert.equal(body.field, "alertPlatform");
});
