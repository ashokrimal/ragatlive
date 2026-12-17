import assert from "node:assert/strict";
import test from "node:test";

import { createRequest, listAlertCandidates, registerDonor } from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("a voice-opted-in donor is included in alert candidates", async () => {
  clearMemoryStore();
  process.env.TWILIO_ACCOUNT_SID = "AC_test";
  process.env.TWILIO_AUTH_TOKEN = "token_test";
  process.env.TWILIO_FROM_NUMBER = "+15550001111";

  try {
    await registerDonor({
      name: "Voice Donor",
      bloodGroup: "O+",
      phone: "9800000911",
      city: "Kathmandu",
      district: "Kathmandu",
      whatsappOptIn: false,
      voiceOptIn: true,
    });

    const request = await createRequest({
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Some Hospital",
      city: "Kathmandu",
      district: "Kathmandu",
      contactPhone: "9800000999",
    });

    const candidates = await listAlertCandidates(request, 10);
    assert.ok(candidates.some((candidate) => candidate.channel === "VOICE"));
  } finally {
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_FROM_NUMBER;
  }
});