import assert from "node:assert/strict";
import test from "node:test";

import { POST } from "../src/app/api/requests/[code]/check-in/route";
import {
  createRequest,
  getDonorByPhone,
  registerDonor,
  recordDonorResponse,
} from "../src/server/db";
import { memResetStore } from "../src/server/db/memory";
import {
  DONOR_DEVICE_COOKIE,
  signDonorDeviceToken,
} from "../src/server/donor-device";
import { normalizePhone } from "../src/shared/utils";

async function setup() {
  memResetStore();
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+977980000799",
  });
  const donor = await registerDonor({
    name: "Test Donor",
    bloodGroup: "O+",
    phone: "+977980000810",
    city: "Kathmandu",
    district: "Kathmandu",
    whatsappOptIn: true,
  });
  const store = (globalThis as any).__ragatLiveMemoryDb;
  store.donorAlerts.push({
    id: "a1",
    requestId: request.id,
    phone: donor.phone,
    channel: "WHATSAPP",
    status: "SENT",
    createdAt: new Date().toISOString(),
  });
  await recordDonorResponse(request.id, donor.phone, "OFFERED");
  process.env.ALERT_SIGNING_SECRET = "test-checkin-secret";
  const token = signDonorDeviceToken(donor.id, donor.phone);
  assert.ok(token);
  return { request, donor, cookie: `${DONOR_DEVICE_COOKIE}=${token}` };
}

test("check-in requires a donor device cookie", async () => {
  const { request, donor } = await setup();
  const res = await POST(
    new Request(`http://localhost/api/requests/${request.shortCode}/check-in`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ donorPhone: donor.phone, status: "DONATED" }),
    }),
    { params: Promise.resolve({ code: request.shortCode }) },
  );
  assert.equal(res.status, 401);
});

test("mismatched phone is rejected", async () => {
  const { request, cookie } = await setup();
  const res = await POST(
    new Request(`http://localhost/api/requests/${request.shortCode}/check-in`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ donorPhone: "+977999999999", status: "DONATED" }),
    }),
    { params: Promise.resolve({ code: request.shortCode }) },
  );
  assert.equal(res.status, 401);
});

test("a claimed donor can check in with a matching phone", async () => {
  const { request, donor, cookie } = await setup();
  const res = await POST(
    new Request(`http://localhost/api/requests/${request.shortCode}/check-in`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ donorPhone: donor.phone, status: "DONATED" }),
    }),
    { params: Promise.resolve({ code: request.shortCode }) },
  );
  assert.equal(res.status, 200);
});
