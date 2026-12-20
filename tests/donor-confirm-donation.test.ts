import assert from "node:assert/strict";
import test from "node:test";

import { PATCH, POST } from "../src/app/api/donors/route";
import { getDonorByPhone, listAlertCandidates } from "../src/server/db";
import {
  DONOR_DEVICE_COOKIE,
  signDonorDeviceToken,
} from "../src/server/donor-device";
import { resetRateLimitClient } from "../src/server/rate-limit";
import { normalizePhone } from "../src/shared/utils";
import { readFile } from "node:fs/promises";
import path from "node:path";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb = undefined;
  resetRateLimitClient();
}

async function createDonor(phone: string, ip: string) {
  const res = await POST(
    new Request("http://localhost:3000/api/donors", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify({
        name: "Donation Test Donor",
        contactPhone: phone,
        bloodGroup: "O+",
        district: "Kathmandu",
      }),
    }),
  );
  assert.equal(res.status, 201);
}

async function claimCookie(phone: string) {
  process.env.ALERT_SIGNING_SECRET = "test-donation-device-secret";
  const donor = await getDonorByPhone(normalizePhone(phone) ?? phone);
  assert.ok(donor, `no donor for ${phone}`);
  const token = signDonorDeviceToken(donor.id, donor.phone);
  assert.ok(token);
  return `${DONOR_DEVICE_COOKIE}=${token}`;
}

function patchRequest(body: Record<string, unknown>, cookie?: string, ip = "198.51.100.90") {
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

test("a claimed donor can record a donation from the web", async () => {
  clearMemoryStore();
  const phone = "9841003001";
  await createDonor(phone, "198.51.100.91");
  const cookie = await claimCookie(phone);

  const res = await PATCH(patchRequest({ donated: true }, cookie, "198.51.100.92"));
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    donor: { lastDonatedAt: string | null; donationCount: number; isAvailable: boolean };
  };
  assert.ok(body.donor.lastDonatedAt);
  assert.ok((body.donor.donationCount ?? 0) >= 1);
  assert.equal(body.donor.isAvailable, true);

  const donor = await getDonorByPhone(normalizePhone(phone) ?? phone);
  assert.ok(donor?.lastDonatedAt);
  const candidates = await listAlertCandidates(
    {
      id: "r1",
      shortCode: "R1",
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "CRITICAL",
      patientName: null,
      hospitalName: "Test Hospital",
      city: "Kathmandu",
      district: "Kathmandu",
      contactPhone: "+9779800000999",
      requesterWaId: "+9779800000999",
      status: "ACTIVE",
      source: "WEB",
      notes: null,
      createdAt: new Date().toISOString(),
      fulfilledAt: null,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    },
    25,
  );
  assert.deepEqual(candidates, []);
});

test("recording a donation without a claimed device is rejected", async () => {
  clearMemoryStore();
  const phone = "9841003002";
  await createDonor(phone, "198.51.100.93");

  const res = await PATCH(patchRequest({ donated: true }, undefined, "198.51.100.94"));
  assert.equal(res.status, 401);

  const donor = await getDonorByPhone(normalizePhone(phone) ?? phone);
  assert.equal(donor?.lastDonatedAt, null);
});

test("DeviceClaim exposes a donation confirmation action", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/DeviceClaim.tsx"),
    "utf8",
  );
  assert.match(source, /async function markDonated\(\)/);
  assert.match(source, /JSON\.stringify\(\{ donated: true \}\)/);
  assert.match(source, /t\.donorForm\.markDonated/);
  assert.match(source, /t\.donorForm\.donationRecorded/);

  for (const locale of ["en", "ne"]) {
    const localeSource = await readFile(
      path.join(process.cwd(), `src/shared/i18n/locales/${locale}.ts`),
      "utf8",
    );
    assert.match(localeSource, /markDonated:/);
    assert.match(localeSource, /donationRecorded:/);
  }
});
