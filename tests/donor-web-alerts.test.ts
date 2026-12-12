import assert from "node:assert/strict";
import test from "node:test";

import { GET as getWebAlerts } from "../src/app/api/donors/alerts/route";
import { createBloodRequest } from "../src/features/requests/service";
import {
  listDonorWebAlerts,
  registerDonor,
  updateDonorAlertPreferences,
} from "../src/server/db";
import { signDonorDeviceToken } from "../src/server/donor-device";
import { resetRateLimitClient } from "../src/server/rate-limit";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

async function postRequest(input: {
  bloodGroup: string;
  district: string;
  city?: string;
  hospitalName: string;
  contactPhone: string;
  ip: string;
}) {
  const outcome = await createBloodRequest(
    {
      bloodGroup: input.bloodGroup,
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: input.hospitalName,
      city: input.city ?? input.district,
      district: input.district,
      contactPhone: input.contactPhone,
    },
    { channel: "WEB", origin: "https://ragat.live", ip: input.ip },
  );
  assert.equal(outcome.ok, true);
  if (!outcome.ok) throw new Error("request was not created");
  return outcome.request;
}

test("a claimed device sees matching active requests without contact data", async () => {
  clearMemoryStore();
  process.env.ALERT_SIGNING_SECRET = "test-web-alert-secret";

  const donor = await registerDonor({
    name: "Web Donor",
    bloodGroup: "O-",
    phone: "+9779800001001",
    city: "Butwal",
    district: "Rupandehi",
    whatsappOptIn: false,
  });
  const request = await postRequest({
    bloodGroup: "A+",
    district: "Rupandehi",
    hospitalName: "Lumbini Provincial Hospital",
    contactPhone: "+9779800001002",
    ip: "203.0.113.10",
  });

  const token = signDonorDeviceToken(donor.id, donor.phone);
  assert.ok(token);

  const response = await getWebAlerts(
    new Request("http://localhost/api/donors/alerts", {
      headers: { cookie: `ragat_donor_device=${token}` },
    }),
  );
  const body = (await response.json()) as {
    alerts: Array<{ shortCode: string }>;
  };

  assert.equal(response.status, 200);
  assert.deepEqual(
    body.alerts.map((alert) => alert.shortCode),
    [request.shortCode],
  );
  const text = JSON.stringify(body);
  assert.doesNotMatch(text, /9800001002/);
  assert.doesNotMatch(text, /contactPhone|notes/);
});

test("a device without a claim gets no alerts", async () => {
  clearMemoryStore();

  const response = await getWebAlerts(
    new Request("http://localhost/api/donors/alerts"),
  );
  const body = (await response.json()) as { alerts: unknown[] };

  assert.equal(response.status, 401);
  assert.deepEqual(body.alerts, []);
});

test("the inbox excludes wrong district, incompatible group and paused donors", async () => {
  clearMemoryStore();

  const donor = await registerDonor({
    name: "AB Donor",
    bloodGroup: "AB+",
    phone: "+9779800001011",
    city: "Butwal",
    district: "Rupandehi",
  });

  await postRequest({
    bloodGroup: "O+",
    district: "Rupandehi",
    hospitalName: "Wrong Group Hospital",
    contactPhone: "+9779800001012",
    ip: "203.0.113.11",
  });
  await postRequest({
    bloodGroup: "AB+",
    district: "Kathmandu",
    hospitalName: "Wrong District Hospital",
    contactPhone: "+9779800001013",
    ip: "203.0.113.12",
  });
  const match = await postRequest({
    bloodGroup: "AB+",
    district: "Rupandehi",
    hospitalName: "Matching Hospital",
    contactPhone: "+9779800001014",
    ip: "203.0.113.13",
  });

  const alerts = await listDonorWebAlerts(donor.phone);
  assert.deepEqual(
    alerts.map((alert) => alert.shortCode),
    [match.shortCode],
  );

  await updateDonorAlertPreferences(donor.phone, { isAvailable: false });
  assert.deepEqual(await listDonorWebAlerts(donor.phone), []);
});

test("a donor inside the 90-day cooldown gets no web alerts", async () => {
  clearMemoryStore();

  const donor = await registerDonor({
    name: "Recent Donor",
    bloodGroup: "O-",
    phone: "+9779800001021",
    city: "Butwal",
    district: "Rupandehi",
    lastDonatedAt: new Date().toISOString(),
  });

  await postRequest({
    bloodGroup: "B+",
    district: "Rupandehi",
    hospitalName: "Cooldown Hospital",
    contactPhone: "+9779800001022",
    ip: "203.0.113.14",
  });

  assert.deepEqual(await listDonorWebAlerts(donor.phone), []);
});
