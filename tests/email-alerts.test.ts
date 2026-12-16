import assert from "node:assert/strict";
import test from "node:test";
import {
  PATCH as patchDonorRoute,
  POST as postDonorRoute,
} from "../src/app/api/donors/route";
import { POST as unsubscribeRoute } from "../src/app/api/donors/unsubscribe/route";
import { dispatchDonorAlerts } from "@/server/alerts";
import {
  createRequest,
  getDonorByPhone,
  listAlertCandidates,
  listEmailAlertCandidates,
  optOutDonorEmail,
  issuePhoneOtp,
  registerDonor,
  verifyPhoneOtp,
} from "../src/server/db";
import {
  buildEmailAlertContent,
  dispatchEmailAlerts,
  isHighUrgency,
} from "@/server/email/alerts";
import { emailAlertConfig } from "@/server/email/client";
import {
  signEmailOptOutToken,
  verifyEmailOptOutToken,
} from "@/server/email/unsubscribe-token";
import { resetRateLimitClient } from "@/server/rate-limit";
import {
  DONOR_DEVICE_COOKIE,
  signDonorDeviceToken,
} from "@/server/donor-device";
import type { BloodRequest } from "@/shared/types";
import { maskEmail, normalizeEmail, normalizePhone } from "@/shared/utils";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

const sampleRequest: BloodRequest = {
  id: "8f0b1f0e-0000-4000-8000-000000000099",
  shortCode: "R991",
  bloodGroup: "A+",
  unitsNeeded: 2,
  urgency: "CRITICAL",
  patientName: null,
  hospitalName: 'Teaching <Hospital> & "Care"',
  city: "Kathmandu",
  district: "Kathmandu",
  contactPhone: "+9779800000099",
  requesterWaId: "+9779800000099",
  status: "ACTIVE",
  source: "WEB",
  notes: "<script>alert(1)</script>Ward 4",
  createdAt: new Date().toISOString(),
  fulfilledAt: null,
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
};

test("normalizeEmail validates, lowercases, and rejects header injection", () => {
  assert.equal(
    normalizeEmail("  Sita.Gurung@Example.COM "),
    "sita.gurung@example.com",
  );
  assert.equal(normalizeEmail("bad\nCc:evil@example.com"), null);
  assert.equal(normalizeEmail("bad\r@example.com"), null);
  assert.equal(normalizeEmail("not-an-email"), null);
  assert.equal(maskEmail("sita@example.com"), "s***@example.com");
});

test("emailAlertConfig requires both RESEND_API_KEY and EMAIL_FROM", () => {
  const saved = { ...process.env };
  try {
    delete process.env.RESEND_API_KEY;
    process.env.EMAIL_FROM = "RagatLive <alerts@ragat.live>";
    assert.equal(emailAlertConfig().configured, false);

    process.env.RESEND_API_KEY = "re_test_key";
    delete process.env.EMAIL_FROM;
    assert.equal(emailAlertConfig().configured, false);

    process.env.EMAIL_FROM = "RagatLive <alerts@ragat.live>";
    assert.equal(emailAlertConfig().configured, true);
  } finally {
    process.env = saved;
  }
});

test("only CRITICAL and URGENT are classified as high-urgency", () => {
  assert.equal(isHighUrgency("CRITICAL"), true);
  assert.equal(isHighUrgency("URGENT"), true);
  assert.equal(isHighUrgency("NORMAL"), false);
});

test("buildEmailAlertContent HTML-escapes untrusted request fields", () => {
  const { subject, html, text } = buildEmailAlertContent(
    sampleRequest,
    "https://ragat.live",
    "https://ragat.live/donor/unsubscribe?token=abc",
  );
  assert.match(subject, /\[CRITICAL\] A\+ blood needed/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /Teaching &lt;Hospital&gt; &amp; &quot;Care&quot;/);
  assert.match(text, /https:\/\/ragat\.live\/r\/R991/);
});

test("opt-out tokens verify cleanly and reject tampering", () => {
  const token = signEmailOptOutToken("+9779800000010", "donor@example.com");
  const verified = verifyEmailOptOutToken(token);
  assert.deepEqual(verified, {
    phone: "+9779800000010",
    email: "donor@example.com",
  });
  assert.equal(verifyEmailOptOutToken(`${token}x`), null);
  assert.equal(verifyEmailOptOutToken("invalid"), null);
});

test("email opt-in matching, high-urgency filtering, deduplication, and opt-out work end to end", async () => {
  clearMemoryStore();
  const savedEnv = { ...process.env };
  const savedFetch = globalThis.fetch;

  await registerDonor({
    name: "Email Only Donor",
    bloodGroup: "O-",
    phone: "+9779800000011",
    city: "Kathmandu",
    district: "Kathmandu",
    email: "emailonly@example.com",
    emailOptIn: true,
    whatsappOptIn: false,
  });

  await registerDonor({
    name: "WhatsApp Only Donor",
    bloodGroup: "A+",
    phone: "+9779800000012",
    city: "Kathmandu",
    district: "Kathmandu",
    email: "waonly@example.com",
    emailOptIn: false,
    whatsappOptIn: true,
  });

  await registerDonor({
    name: "Both Channels Donor",
    bloodGroup: "O+",
    phone: "+9779800000013",
    city: "Kathmandu",
    district: "Kathmandu",
    email: "both@example.com",
    emailOptIn: true,
    whatsappOptIn: true,
  });

  const criticalReq = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 1,
    urgency: "CRITICAL",
    hospitalName: "Bir Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000099",
  });

  const waCandidates = await listAlertCandidates(criticalReq, 25);
  assert.deepEqual(
    waCandidates.map((c) => c.phone).sort(),
    ["+9779800000012", "+9779800000013"],
  );

  const emailCandidates = await listEmailAlertCandidates(criticalReq, 25);
  assert.deepEqual(
    emailCandidates.map((c) => c.email).sort(),
    ["both@example.com", "emailonly@example.com"],
  );

  const sentTo: string[] = [];
  process.env.RESEND_API_KEY = "re_test_123";
  process.env.EMAIL_FROM = "RagatLive <alerts@ragat.live>";
  delete process.env.WHATSAPP_ALERT_TEMPLATE;
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const payload = JSON.parse(String(init?.body ?? "{}")) as { to?: string[] };
    if (payload.to?.[0]) sentTo.push(payload.to[0]);
    return new Response(JSON.stringify({ id: `em_${sentTo.length}` }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    // NORMAL urgency should not trigger email alerts
    const normalReq = await createRequest({
      bloodGroup: "A+",
      unitsNeeded: 1,
      urgency: "NORMAL",
      hospitalName: "Bir Hospital",
      city: "Kathmandu",
      district: "Kathmandu",
      contactPhone: "+9779800000098",
    });
    const skippedRes = await dispatchEmailAlerts(
      normalReq,
      "https://ragat.live",
    );
    assert.equal(skippedRes.skipped, "low-urgency");
    assert.equal(sentTo.length, 0);

    // CRITICAL request dispatches via dispatchDonorAlerts even if WhatsApp is off
    const res1 = await dispatchDonorAlerts(criticalReq, "https://ragat.live");
    assert.equal(res1.configured, false);
    assert.equal(res1.email?.configured, true);
    assert.equal(res1.email?.matched, 2);
    assert.equal(res1.email?.sent, 2);
    assert.deepEqual([...sentTo].sort(), [
      "both@example.com",
      "emailonly@example.com",
    ]);

    // Re-running dispatch for the same request does not duplicate emails
    const res2 = await dispatchEmailAlerts(criticalReq, "https://ragat.live");
    assert.equal(res2.sent, 0);
    assert.equal(sentTo.length, 2);

    // Opting out stops future email alerts for that donor
    await optOutDonorEmail("+9779800000011", "emailonly@example.com");
    const afterOptOut = await listEmailAlertCandidates(criticalReq, 25);
    assert.deepEqual(
      afterOptOut.map((c) => c.email),
      ["both@example.com"],
    );
  } finally {
    process.env = savedEnv;
    globalThis.fetch = savedFetch;
  }
});

test("donor API validates email opt-in and signed unsubscribe route opts out donor", async () => {
  clearMemoryStore();

  // Rejects emailOptIn without email
  const badRes = await postDonorRoute(
    new Request("http://localhost:3000/api/donors", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.20",
      },
      body: JSON.stringify({
        name: "Sita",
        contactPhone: "9841000021",
        bloodGroup: "O+",
        district: "Kathmandu",
        alertChannel: "EMAIL",
      }),
    }),
  );
  assert.equal(badRes.status, 400);

  // Verify the phone before registering (anti-prank)
  const { code: donorCode } = await issuePhoneOtp("9841000021");
  await verifyPhoneOtp("9841000021", donorCode);

  // Accepts EMAIL alertChannel with valid email and masks email in response
  const okRes = await postDonorRoute(
    new Request("http://localhost:3000/api/donors", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.21",
      },
      body: JSON.stringify({
        name: "Sita",
        contactPhone: "9841000021",
        bloodGroup: "O+",
        district: "Kathmandu",
        alertChannel: "EMAIL",
        email: "Sita@Example.com",
      }),
    }),
  );
  assert.equal(okRes.status, 201);
  const okBody = (await okRes.json()) as {
    donor: {
      emailOptIn: boolean;
      whatsappOptIn: boolean;
      emailMasked: string | null;
      email?: string;
    };
  };
  assert.equal(okBody.donor.emailOptIn, true);
  assert.equal(okBody.donor.whatsappOptIn, false);
  assert.equal(okBody.donor.emailMasked, "s***@example.com");
  assert.equal(okBody.donor.email, undefined);

  // PATCH can switch preferences cleanly from a claimed device
  process.env.ALERT_SIGNING_SECRET = "test-email-device-secret";
  const donor = await getDonorByPhone(normalizePhone("9841000021") ?? "9841000021");
  assert.ok(donor);
  const deviceToken = signDonorDeviceToken(donor.id, donor.phone);
  assert.ok(deviceToken);
  const patchRes = await patchDonorRoute(
    new Request("http://localhost:3000/api/donors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie: `${DONOR_DEVICE_COOKIE}=${deviceToken}`,
      },
      body: JSON.stringify({
        contactPhone: "9841000021",
        alertChannel: "BOTH",
      }),
    }),
  );
  assert.equal(patchRes.status, 200);
  const patchBody = (await patchRes.json()) as {
    donor: { emailOptIn: boolean; whatsappOptIn: boolean };
  };
  assert.equal(patchBody.donor.emailOptIn, true);
  assert.equal(patchBody.donor.whatsappOptIn, true);

  // Signed unsubscribe disables emailOptIn while keeping donor profile
  const token = signEmailOptOutToken("+9779841000021", "sita@example.com");
  const unsubRes = await unsubscribeRoute(
    new Request("http://localhost:3000/api/donors/unsubscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    }),
  );
  assert.equal(unsubRes.status, 200);
  const unsubBody = (await unsubRes.json()) as {
    ok: boolean;
    emailOptIn: boolean;
    emailMasked: string | null;
  };
  assert.equal(unsubBody.ok, true);
  assert.equal(unsubBody.emailOptIn, false);
  assert.equal(unsubBody.emailMasked, "s***@example.com");
});
