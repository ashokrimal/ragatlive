import assert from "node:assert/strict";
import test from "node:test";

import { handleIncomingMessage } from "../src/features/whatsapp/handlers";
import {
  createRequest,
  getDonorByPhone,
  listAlertCandidates,
  markDonorDonated,
  registerDonor,
  updateDonorAlertPreferences,
} from "../src/server/db";
import type { BloodRequest } from "../src/shared/types";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

const requestInLalitpur: BloodRequest = {
  id: "8f0b1f0e-0000-4000-8000-000000000077",
  shortCode: "R771",
  bloodGroup: "O+",
  unitsNeeded: 1,
  urgency: "CRITICAL",
  patientName: null,
  hospitalName: "Patan Hospital",
  city: "Lalitpur",
  district: "Lalitpur",
  contactPhone: "+9779800000099",
  requesterWaId: "+9779800000099",
  status: "ACTIVE",
  source: "WEB",
  notes: null,
  createdAt: new Date().toISOString(),
  fulfilledAt: null,
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
};

test("cross-district preference alerts a donor outside their home district", async () => {
  clearMemoryStore();

  const donor = await registerDonor({
    name: "Cross District Donor",
    bloodGroup: "O+",
    phone: "+9779800000701",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000701",
  });

  await updateDonorAlertPreferences(donor.phone, {
    alertDistricts: ["Lalitpur"],
  });

  const candidates = await listAlertCandidates(requestInLalitpur, 25);
  assert.deepEqual(candidates.map((c) => c.phone), ["+9779800000701"]);
});

test("empty district preference keeps home-district-only matching", async () => {
  clearMemoryStore();

  await registerDonor({
    name: "Home District Donor",
    bloodGroup: "O+",
    phone: "+9779800000702",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000702",
  });

  const candidates = await listAlertCandidates(requestInLalitpur, 25);
  assert.deepEqual(candidates, []);
});

test("WhatsApp DISTRICTS command updates donor preferences", async () => {
  clearMemoryStore();

  await registerDonor({
    name: "Bot Donor",
    bloodGroup: "O+",
    phone: "+9779800000703",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000703",
  });

  const result = await handleIncomingMessage(
    "+9779800000703",
    "districts Lalitpur, Bhaktapur",
    "https://ragat.live",
  );
  assert.match(result.replies.join(" "), /Lalitpur, Bhaktapur/);

  const updated = await getDonorByPhone("+9779800000703");
  assert.deepEqual(updated?.alertDistricts, ["Lalitpur", "Bhaktapur"]);
});

test("WhatsApp GROUPS command updates donor preferences", async () => {
  clearMemoryStore();

  await registerDonor({
    name: "Bot Donor",
    bloodGroup: "O+",
    phone: "+9779800000704",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000704",
  });

  const result = await handleIncomingMessage(
    "+9779800000704",
    "groups A+, B+",
    "https://ragat.live",
  );
  assert.match(result.replies.join(" "), /A\+, B\+/);

  const updated = await getDonorByPhone("+9779800000704");
  assert.deepEqual(updated?.alertBloodGroups, ["A+", "B+"]);
});

test("donor can choose a preferred alert platform", async () => {
  clearMemoryStore();

  const donor = await registerDonor({
    name: "Preference Donor",
    bloodGroup: "O+",
    phone: "+9779800000705",
    city: "Lalitpur",
    district: "Lalitpur",
    waId: "tg:705001",
    discordUserId: "discord-705",
  });

  const updated = await updateDonorAlertPreferences(donor.phone, {
    alertPlatform: "DISCORD",
  });
  assert.equal(updated?.alertPlatform, "DISCORD");

  const reread = await getDonorByPhone(donor.phone);
  assert.equal(reread?.alertPlatform, "DISCORD");
});

test("a null alert platform alerts every linked platform", async () => {
  clearMemoryStore();

  await registerDonor({
    name: "All Platforms Donor",
    bloodGroup: "O+",
    phone: "+9779800000706",
    city: "Lalitpur",
    district: "Lalitpur",
    waId: "tg:706001",
    discordUserId: "discord-706",
    alertPlatform: null,
  });

  const candidates = await listAlertCandidates(requestInLalitpur, 25);
  assert.deepEqual(
    candidates.map((candidate) => candidate.channel).sort(),
    ["DISCORD", "TELEGRAM"],
  );
});

test("a donation keeps the donor available but pauses alerts for 90 days", async () => {
  clearMemoryStore();

  const donor = await registerDonor({
    name: "Recent Donor",
    bloodGroup: "O+",
    phone: "+9779800000708",
    city: "Lalitpur",
    district: "Lalitpur",
    waId: "+9779800000708",
  });

  assert.equal((await listAlertCandidates(requestInLalitpur, 25)).length, 1);

  const donated = await markDonorDonated(donor.phone);
  assert.equal(donated?.isAvailable, true);
  assert.equal((await getDonorByPhone(donor.phone))?.isAvailable, true);
  assert.deepEqual(await listAlertCandidates(requestInLalitpur, 25), []);

  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: {
        donors: Array<{ phone: string; lastDonatedAt: string | null }>;
      };
    }
  ).__ragatLiveMemoryDb;
  const stored = store.donors.find((row) => row.phone === donor.phone);
  assert.ok(stored);
  stored.lastDonatedAt = new Date(
    Date.now() - 91 * 86_400_000,
  ).toISOString();

  assert.deepEqual(
    (await listAlertCandidates(requestInLalitpur, 25)).map((c) => c.phone),
    [donor.phone],
  );
});

test("SMS opt-in adds an SMS alert candidate when SMS is configured", async () => {
  clearMemoryStore();
  const savedEnv = { ...process.env };
  process.env.SMS_PROVIDER = "twilio";
  process.env.TWILIO_ACCOUNT_SID = "AC_test";
  process.env.TWILIO_AUTH_TOKEN = "token_test";
  process.env.TWILIO_FROM_NUMBER = "+15550001111";

  try {
    await registerDonor({
      name: "SMS Donor",
      bloodGroup: "O+",
      phone: "+9779800000709",
      city: "Lalitpur",
      district: "Lalitpur",
      whatsappOptIn: false,
      smsOptIn: true,
    });

    const candidates = await listAlertCandidates(requestInLalitpur, 25);
    assert.deepEqual(
      candidates.map((candidate) => ({
        phone: candidate.phone,
        channel: candidate.channel,
      })),
      [{ phone: "+9779800000709", channel: "SMS" }],
    );
  } finally {
    process.env = savedEnv;
  }
});

test("SMS opt-in is not a candidate when SMS is not configured", async () => {
  clearMemoryStore();
  const savedEnv = { ...process.env };
  delete process.env.SMS_PROVIDER;
  delete process.env.TWILIO_ACCOUNT_SID;
  delete process.env.TWILIO_AUTH_TOKEN;
  delete process.env.TWILIO_FROM_NUMBER;

  try {
    await registerDonor({
      name: "Unconfigured SMS Donor",
      bloodGroup: "O+",
      phone: "+9779800000710",
      city: "Lalitpur",
      district: "Lalitpur",
      whatsappOptIn: false,
      smsOptIn: true,
    });

    assert.deepEqual(await listAlertCandidates(requestInLalitpur, 25), []);
  } finally {
    process.env = savedEnv;
  }
});

test("a preferred alert platform limits candidate channels", async () => {
  clearMemoryStore();

  await registerDonor({
    name: "Discord Preference Donor",
    bloodGroup: "O+",
    phone: "+9779800000707",
    city: "Lalitpur",
    district: "Lalitpur",
    waId: "tg:707001",
    discordUserId: "discord-707",
    alertPlatform: "DISCORD",
  });

  const candidates = await listAlertCandidates(requestInLalitpur, 25);
  assert.deepEqual(candidates.map((candidate) => candidate.channel), ["DISCORD"]);
});