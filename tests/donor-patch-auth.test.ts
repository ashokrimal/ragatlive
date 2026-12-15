import assert from "node:assert/strict";
import test from "node:test";

import { PATCH, POST } from "../src/app/api/donors/route";
import {
  DONOR_DEVICE_COOKIE,
  signDonorDeviceToken,
} from "../src/server/donor-device";
import { getDonorByPhone, issuePhoneOtp, registerDonor, verifyPhoneOtp } from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

function request(
  method: string,
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
) {
  return new Request("http://localhost:3000/api/donors", {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

async function seedDonor(phone: string) {
  return registerDonor({
    name: "Victim Donor",
    bloodGroup: "O+",
    phone,
    city: "Kathmandu",
    district: "Kathmandu",
  });
}

test("PATCH with a phone number alone is rejected and changes nothing", async () => {
  clearMemoryStore();
  process.env.ALERT_SIGNING_SECRET = "patch-auth-test-secret";
  const phone = "+9779800000901";
  await seedDonor(phone);

  const res = await PATCH(
    request("PATCH", {
      contactPhone: phone,
      email: "attacker@example.com",
      emailOptIn: true,
      isAvailable: false,
    }),
  );

  assert.equal(res.status, 403);
  const body = (await res.json()) as { field?: string };
  assert.equal(body.field, "contactPhone");

  const stored = await getDonorByPhone(phone);
  assert.ok(stored);
  assert.equal(stored.email ?? null, null);
  assert.equal(stored.isAvailable, true);
});

test("PATCH with a verified phone is allowed", async () => {
  clearMemoryStore();
  process.env.ALERT_SIGNING_SECRET = "patch-auth-test-secret";
  const phone = "+9779800000902";
  await seedDonor(phone);

  const { code } = await issuePhoneOtp(phone);
  const verified = await verifyPhoneOtp(phone, code);
  assert.equal(verified.ok, true);

  const res = await PATCH(
    request("PATCH", { contactPhone: phone, isAvailable: false }),
  );
  assert.equal(res.status, 200);
});

test("PATCH with a device claim cookie is allowed", async () => {
  clearMemoryStore();
  process.env.ALERT_SIGNING_SECRET = "patch-auth-test-secret";
  const phone = "+9779800000903";
  const donor = await seedDonor(phone);
  const token = signDonorDeviceToken(donor.id, phone);
  assert.ok(token);

  const res = await PATCH(
    request(
      "PATCH",
      { isAvailable: false },
      { cookie: `${DONOR_DEVICE_COOKIE}=${token}` },
    ),
  );
  assert.equal(res.status, 200);
  const body = (await res.json()) as { donor: { isAvailable: boolean } };
  assert.equal(body.donor.isAvailable, false);
});

test("POST cannot overwrite a registered number without proof", async () => {
  clearMemoryStore();
  process.env.ALERT_SIGNING_SECRET = "patch-auth-test-secret";
  const phone = "+9779800000904";
  await seedDonor(phone);

  const res = await POST(
    request("POST", {
      name: "Attacker",
      contactPhone: phone,
      bloodGroup: "A+",
      district: "Lalitpur",
      email: "attacker@example.com",
      emailOptIn: true,
    }),
  );
  assert.equal(res.status, 403);

  const stored = await getDonorByPhone(phone);
  assert.ok(stored);
  assert.equal(stored.name, "Victim Donor");
  assert.equal(stored.bloodGroup, "O+");
});

test("POST to a new number still registers", async () => {
  clearMemoryStore();
  process.env.ALERT_SIGNING_SECRET = "patch-auth-test-secret";

  const res = await POST(
    request("POST", {
      name: "New Donor",
      contactPhone: "+9779800000905",
      bloodGroup: "O+",
      district: "Kathmandu",
    }),
  );
  assert.equal(res.status, 201);
});
