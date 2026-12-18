import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { PATCH, POST } from "../src/app/api/donors/route";
import { GET as getClaim } from "../src/app/api/donors/claim/route";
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
  process.env.ALERT_SIGNING_SECRET = "test-predictive-device-secret";
  const donor = await getDonorByPhone(normalizePhone(phone) ?? phone);
  assert.ok(donor, `no donor for ${phone}`);
  const token = signDonorDeviceToken(donor.id, donor.phone);
  assert.ok(token);
  return `${DONOR_DEVICE_COOKIE}=${token}`;
}

test("a donor can opt in at registration and opt out from the donor page API", async () => {
  clearMemoryStore();
  const phone = "9841003001";

  const register = await POST(
    new Request("http://localhost:3000/api/donors", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.201",
      },
      body: JSON.stringify({
        name: "Shortage Alert Donor",
        contactPhone: phone,
        bloodGroup: "O+",
        district: "Kathmandu",
        predictiveOptIn: true,
      }),
    }),
  );
  assert.equal(register.status, 201);
  const registered = (await register.json()) as {
    donor: { predictiveOptIn: boolean };
  };
  assert.equal(registered.donor.predictiveOptIn, true);

  const cookie = await claimCookie(phone);

  const claim = await getClaim(
    new Request("http://localhost:3000/api/donors/claim", {
      headers: { cookie },
    }),
  );
  assert.equal(claim.status, 200);
  const claimBody = (await claim.json()) as {
    donor: { predictiveOptIn: boolean };
  };
  assert.equal(claimBody.donor.predictiveOptIn, true);

  const off = await PATCH(
    new Request("http://localhost:3000/api/donors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie,
      },
      body: JSON.stringify({ predictiveOptIn: false }),
    }),
  );
  assert.equal(off.status, 200);
  const offBody = (await off.json()) as {
    donor: { predictiveOptIn: boolean };
  };
  assert.equal(offBody.donor.predictiveOptIn, false);
  assert.equal(
    (await getDonorByPhone(normalizePhone(phone) ?? phone))?.predictiveOptIn,
    false,
  );

  const on = await PATCH(
    new Request("http://localhost:3000/api/donors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie,
      },
      body: JSON.stringify({ predictiveOptIn: true }),
    }),
  );
  assert.equal(on.status, 200);
  const onBody = (await on.json()) as {
    donor: { predictiveOptIn: boolean };
  };
  assert.equal(onBody.donor.predictiveOptIn, true);
});

test("the donor manage panel shows a shortage-alert opt in/out switch", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/DonorForm.tsx"),
    "utf8",
  );
  assert.match(source, /t\.donorForm\.managePredictiveToggle/);
  assert.match(source, /t\.donorForm\.managePredictiveBody/);
  assert.match(source, /updatePredictive\(!predictiveOptIn\)/);
  assert.match(source, /predictiveOptIn:\s*enable/);

  for (const locale of ["en", "ne"]) {
    const dict = await readFile(
      path.join(process.cwd(), `src/shared/i18n/locales/${locale}.ts`),
      "utf8",
    );
    assert.match(dict, /managePredictiveToggle:/);
    assert.match(dict, /managePredictiveBody:/);
    assert.match(dict, /managePredictiveAria:/);
    assert.match(dict, /managePredictiveSaved:/);
    assert.match(dict, /managePredictiveDisabled:/);
  }
});
