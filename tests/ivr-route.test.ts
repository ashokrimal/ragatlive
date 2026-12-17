import assert from "node:assert/strict";
import test from "node:test";

import { createRequest } from "../src/server/db";
import { GET, POST } from "../src/app/api/voice/ivr/route";
import { verifyTwilioSignature } from "../src/server/twilio/signature";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("ivr route reads an active request", async () => {
  clearMemoryStore();
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000901",
  });

  delete process.env.TWILIO_AUTH_TOKEN;
  const response = await GET(
    new Request(
      `http://localhost:3000/api/voice/ivr?code=${request.shortCode}&phone=9800000902`,
    ),
  );
  const text = await response.text();
  assert.equal(response.status, 200);
  assert.match(text, /Some Hospital/);
  assert.match(text, /Press 1/);
});

test("ivr route records a yes reply", async () => {
  clearMemoryStore();
  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Another Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000903",
  });

  delete process.env.TWILIO_AUTH_TOKEN;
  const response = await POST(
    new Request(
      `http://localhost:3000/api/voice/ivr?code=${request.shortCode}&phone=9800000904`,
      {
        method: "POST",
        body: new URLSearchParams({ Digits: "1" }),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      },
    ),
  );
  const text = await response.text();
  assert.equal(response.status, 200);
  assert.match(text, /offer has been recorded|recorded your offer/);
});

test("ivr route rejects a bad twilio signature", async () => {
  process.env.TWILIO_AUTH_TOKEN = "secret";
  try {
    const response = await GET(
      new Request("http://localhost:3000/api/voice/ivr?code=NOPE", {
        headers: { "x-twilio-signature": "bad" },
      }),
    );
    assert.equal(response.status, 403);
  } finally {
    delete process.env.TWILIO_AUTH_TOKEN;
  }
});

test("twilio signature helper validates a signed request", () => {
  const url = "http://localhost:3000/api/voice/ivr?code=ABC";
  const params: Record<string, string> = { Digits: "1" };
  const token = "secret";
  const payload =
    url +
    Object.keys(params)
      .sort()
      .map((key) => key + params[key])
      .join("");
  const { createHmac } = require("node:crypto");
  const signature = createHmac("sha1", token).update(payload).digest("base64");
  assert.equal(verifyTwilioSignature(url, params, signature, token), true);
  assert.equal(verifyTwilioSignature(url, params, "bad", token), false);
});