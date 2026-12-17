import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { POST as verifyPhoneRequest } from "../src/app/api/requests/[code]/verify-phone/route";
import { createRequest, issuePhoneOtp, verifyPhoneOtp } from "../src/server/db";
import { dictionaries } from "../src/shared/i18n";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

async function stamp(code: string) {
  const response = await verifyPhoneRequest(
    new Request(`http://localhost:3000/api/requests/${code}/verify-phone`, {
      method: "POST",
    }),
    { params: Promise.resolve({ code }) },
  );
  return {
    status: response.status,
    body: (await response.json()) as {
      error?: string;
      request?: { phoneVerified?: boolean };
    },
  };
}

test("the request form has no OTP step before submit", async () => {
  const form = await read("src/components/RequestForm.tsx");
  assert.doesNotMatch(form, /\/api\/verify\/phone/);
  assert.doesNotMatch(form, /verifyPhoneOptional/);
  assert.doesNotMatch(form, /otpCode/);
  assert.doesNotMatch(form, /sendOtp|verifyOtp/);
  // The core fields still live in the form.
  assert.match(form, /t\.requestForm\.bloodGroup/);
  assert.match(form, /t\.requestForm\.district/);
  assert.match(form, /t\.requestForm\.hospital/);
  assert.match(form, /t\.requestForm\.phone/);
});

test("the status page offers optional phone verification after posting", async () => {
  const view = await read("src/components/RequestStatusView.tsx");
  assert.match(view, /\/api\/verify\/phone"/);
  assert.match(view, /\/api\/verify\/phone\/confirm/);
  assert.match(view, /\/verify-phone/);
  assert.match(view, /t\.requestStatus\.verifyPhoneTitle/);
  assert.match(view, /t\.requestStatus\.verifyPhoneBody/);
  assert.match(view, /t\.requestStatus\.verifyPhoneSend/);
  assert.match(view, /t\.requestStatus\.verifyPhoneSkip/);
  assert.match(view, /justCreated \|\| Boolean\(closeToken\)/);
  assert.match(view, /request\.phoneVerified/);
});

test("the verify-phone route refuses an unverified phone", async () => {
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000701",
  });
  assert.equal(request.phoneVerified, false);

  const { status } = await stamp(request.shortCode);
  assert.equal(status, 400);
});

test("the verify-phone route stamps the request after the OTP is confirmed", async () => {
  const phone = "9800000702";
  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: phone,
  });

  const { code } = await issuePhoneOtp(phone);
  assert.equal((await verifyPhoneOtp(phone, code)).ok, true);

  const { status, body } = await stamp(request.shortCode);
  assert.equal(status, 200);
  assert.equal(body.request?.phoneVerified, true);
});

test("a closed request cannot gain a verified badge", async () => {
  const phone = "9800000703";
  const request = await createRequest({
    bloodGroup: "B+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: phone,
  });
  const { code } = await issuePhoneOtp(phone);
  assert.equal((await verifyPhoneOtp(phone, code)).ok, true);

  const db = await import("../src/server/db");
  await db.setRequestStatus(request.shortCode, "FULFILLED");
  const { status } = await stamp(request.shortCode);
  assert.equal(status, 409);
});

test("English and Nepali have the post-submit verification text", () => {
  for (const lang of ["en", "ne"] as const) {
    const status = dictionaries[lang].requestStatus;
    assert.ok(status.verifyPhoneTitle.trim().length > 0, `${lang} title missing`);
    assert.ok(status.verifyPhoneBody.trim().length > 0, `${lang} body missing`);
    assert.ok(status.verifyPhoneSend.trim().length > 0, `${lang} send missing`);
    assert.ok(status.verifyPhoneSkip.trim().length > 0, `${lang} skip missing`);
  }
});
