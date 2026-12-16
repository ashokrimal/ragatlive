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

async function createDonor(phone: string, ip: string) {
  const res = await POST(
    new Request("http://localhost:3000/api/donors", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify({
        name: "Pause Test Donor",
        contactPhone: phone,
        bloodGroup: "O+",
        district: "Kathmandu",
      }),
    }),
  );
  assert.equal(res.status, 201);
}

async function claimCookie(phone: string) {
  process.env.ALERT_SIGNING_SECRET = "test-pause-device-secret";
  const donor = await getDonorByPhone(normalizePhone(phone) ?? phone);
  assert.ok(donor, `no donor for ${phone}`);
  const token = signDonorDeviceToken(donor.id, donor.phone);
  assert.ok(token);
  return `${DONOR_DEVICE_COOKIE}=${token}`;
}

function patchRequest(body: Record<string, unknown>, cookie?: string, ip = "198.51.100.60") {
  return new Request("http://localhost:3000/api/donors", {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

test("pause and resume with only a phone number are rejected", async () => {
  clearMemoryStore();
  const phone = "9841002001";
  await createDonor(phone, "198.51.100.61");

  const pause = await PATCH(patchRequest({ contactPhone: phone, isAvailable: false }));
  assert.equal(pause.status, 401);
  const pauseBody = (await pause.json()) as { error?: string };
  assert.match(pauseBody.error ?? "", /Verify your phone/);

  const resume = await PATCH(patchRequest({ contactPhone: phone, isAvailable: true }));
  assert.equal(resume.status, 401);

  const donor = await getDonorByPhone(normalizePhone(phone) ?? phone);
  assert.equal(donor?.isAvailable, true);
});

test("an unverified request cannot change email or district preferences", async () => {
  clearMemoryStore();
  const phone = "9841002002";
  await createDonor(phone, "198.51.100.62");

  const res = await PATCH(
    patchRequest({
      contactPhone: phone,
      email: "someone@example.com",
      emailOptIn: true,
      alertDistricts: ["Kaski"],
    }),
  );
  assert.equal(res.status, 401);
  const donor = await getDonorByPhone(normalizePhone(phone) ?? phone);
  assert.equal(donor?.emailOptIn, false);
  assert.equal(donor?.email, null);
});

test("a claimed device can pause and resume without the number", async () => {
  clearMemoryStore();
  const phone = "9841002003";
  await createDonor(phone, "198.51.100.63");
  const cookie = await claimCookie(phone);

  const pause = await PATCH(patchRequest({ isAvailable: false }, cookie, "198.51.100.64"));
  assert.equal(pause.status, 200);
  const pauseBody = (await pause.json()) as { donor: { isAvailable: boolean } };
  assert.equal(pauseBody.donor.isAvailable, false);

  const resume = await PATCH(patchRequest({ isAvailable: true }, cookie, "198.51.100.65"));
  assert.equal(resume.status, 200);
  const resumeBody = (await resume.json()) as { donor: { isAvailable: boolean } };
  assert.equal(resumeBody.donor.isAvailable, true);
});

test("a claim for another donor cannot change this donor", async () => {
  clearMemoryStore();
  const phone = "9841002004";
  const otherPhone = "9841002005";
  await createDonor(phone, "198.51.100.66");
  await createDonor(otherPhone, "198.51.100.67");
  const otherCookie = await claimCookie(otherPhone);

  const res = await PATCH(
    patchRequest({ contactPhone: phone, isAvailable: false }, otherCookie, "198.51.100.68"),
  );
  assert.equal(res.status, 403);

  const donor = await getDonorByPhone(normalizePhone(phone) ?? phone);
  assert.equal(donor?.isAvailable, true);
});
