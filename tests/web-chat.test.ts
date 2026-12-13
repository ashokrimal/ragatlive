import assert from "node:assert/strict";
import test from "node:test";

import { POST as chat } from "../src/app/api/chat/route";
import { createBloodRequest } from "../src/features/requests/service";
import {
  getDonorByPhone,
  listAlertCandidates,
  registerDonor,
} from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";

function post(sessionId: string, message: string): Promise<Response> {
  return chat(
    new Request("https://ragatlive.test/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionId, message }),
    }),
  );
}

async function replies(response: Response): Promise<string> {
  const data = (await response.json()) as { replies?: string[] };
  return (data.replies ?? []).join("\n");
}

test("a web chat message can post a blood request", async () => {
  resetRateLimitClient();
  const response = await post(
    "web-request-000001",
    "O+ 2 units Bir Hospital Kathmandu 9800000960",
  );

  assert.equal(response.status, 200);
  const data = (await response.json()) as { replies?: string[]; code?: string };
  const text = (data.replies ?? []).join("\n");
  assert.match(text, /is live/);
  assert.match(data.code ?? "", /^R[A-Z0-9]{8}$/);
  assert.match(text, /https:\/\/ragatlive\.test\/r\//);
});

test("a web donor stays unverified and is not a WhatsApp alert target", async () => {
  resetRateLimitClient();
  const session = "web-donor-000001";
  const response = await post(
    session,
    "Register donor A+ Lalitpur 9800000961",
  );

  assert.equal(response.status, 200);
  assert.match(await replies(response), /registered as an .* donor/);

  const donor = await getDonorByPhone("+9779800000961");
  assert.equal(donor?.phoneVerified, false);
  assert.match(donor?.waId ?? "", /^web:/);

  const request = await createBloodRequest(
    {
      bloodGroup: "A+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Patan Hospital",
      district: "Lalitpur",
      contactPhone: "9800000962",
    },
    { channel: "WEB", origin: "https://ragatlive.test" },
  );
  assert.equal(request.ok, true);
  if (!request.ok) return;

  const candidates = await listAlertCandidates(request.request, 25);
  assert.equal(
    candidates.some((candidate) => candidate.phone === "+9779800000961"),
    false,
  );

  const pause = await post(session, "PAUSE");
  assert.equal(pause.status, 200);
  assert.match(await replies(pause), /Matching paused/);
  const paused = await getDonorByPhone("+9779800000961");
  assert.equal(paused?.isAvailable, false);
});

test("web registration does not replace an existing WhatsApp sender id", async () => {
  resetRateLimitClient();
  await registerDonor({
    name: "WhatsApp Donor",
    bloodGroup: "B+",
    phone: "+9779800000963",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000963",
    phoneVerified: true,
  });

  const response = await post(
    "web-donor-000002",
    "Register donor B+ Kathmandu 9800000963",
  );
  assert.equal(response.status, 200);

  const donor = await getDonorByPhone("+9779800000963");
  assert.equal(donor?.waId, "+9779800000963");
  assert.equal(donor?.phoneVerified, true);
});

test("web chat replies to SCHEDULE in the UI language sent by the client", async () => {
  resetRateLimitClient();
  const session = "web-sched-000001";
  const register = await post(session, "Register donor A+ Lalitpur 9800000964");
  assert.equal(register.status, 200);

  const response = await chat(
    new Request("https://ragatlive.test/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionId: session, message: "SCHEDULE SHOW", lang: "ne" }),
    }),
  );
  assert.equal(response.status, 200);
  const text = await replies(response);
  assert.match(text, /कुनै समय तालिका सेट छैन; जुनसुकै समय मिलान।/);
  assert.doesNotMatch(text, /No schedule set/);
});

test("the web chat rejects a malformed session id", async () => {
  const response = await post("short", "hello");
  assert.equal(response.status, 400);
});
