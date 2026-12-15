import assert from "node:assert/strict";
import test from "node:test";

import { PATCH, POST } from "../src/app/api/donors/route";
import { issuePhoneOtp, verifyPhoneOtp } from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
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
  // PATCH now requires proof of ownership (CRIT-02): verify as the owner.
  const { code } = await issuePhoneOtp(phone);
  const verified = await verifyPhoneOtp(phone, code);
  assert.equal(verified.ok, true);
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
