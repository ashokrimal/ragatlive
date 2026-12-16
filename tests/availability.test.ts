import assert from "node:assert/strict";
import test from "node:test";

import {
  applyScheduleFilter,
  formatSchedule,
  normalizeSchedule,
  parseScheduleText,
  scheduleCovers,
  schedulePermits,
  validateSchedule,
  type AvailabilitySchedule,
} from "../src/shared/availability";
import {
  getDonorByPhone,
  listAlertCandidates,
  registerDonor,
  updateDonorAlertPreferences,
} from "../src/server/db";
import {
  DONOR_DEVICE_COOKIE,
  signDonorDeviceToken,
} from "../src/server/donor-device";
import { handleIncomingMessage } from "../src/features/whatsapp/handlers";
import { translateServerMessage } from "../src/shared/i18n";
import { normalizePhone } from "../src/shared/utils";
import {
  rowsToSchedule,
  scheduleRowsValid,
  scheduleToRows,
} from "../src/components/AvailabilityScheduleEditor";
import { PATCH } from "../src/app/api/donors/route";
import { resetRateLimitClient } from "../src/server/rate-limit";
import type { BloodRequest } from "../src/shared/types";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

// 2026-12-14 is a Monday. Nepal is UTC+5:45, so 03:15 UTC = 09:00 NPT.
const MONDAY_9AM_NPT = new Date("2026-12-14T03:15:00Z");
const MONDAY_12PM_NPT = new Date("2026-12-14T06:15:00Z");
const MONDAY_6PM_NPT = new Date("2026-12-14T12:15:00Z");
const TUESDAY_9AM_NPT = new Date("2026-12-15T03:15:00Z");

const MONDAY_9_TO_17: AvailabilitySchedule = [{ day: 1, start: "09:00", end: "17:00" }];

test("scheduleCovers checks day, start and exclusive end in Nepal time", () => {
  assert.equal(scheduleCovers(MONDAY_9_TO_17, MONDAY_9AM_NPT), true);
  assert.equal(scheduleCovers(MONDAY_9_TO_17, MONDAY_12PM_NPT), true);
  assert.equal(scheduleCovers(MONDAY_9_TO_17, MONDAY_6PM_NPT), false);
  assert.equal(scheduleCovers(MONDAY_9_TO_17, TUESDAY_9AM_NPT), false);
  assert.equal(scheduleCovers(MONDAY_9_TO_17, new Date("2026-12-14T02:45:00Z")), false); // 08:30 NPT
  assert.equal(scheduleCovers(MONDAY_9_TO_17, new Date("2026-12-14T11:15:00Z")), false); // 17:00 NPT end
  assert.equal(scheduleCovers(MONDAY_9_TO_17, new Date(Number.NaN)), false);
});

test("scheduleCovers supports multiple windows per day and full days", () => {
  const schedule: AvailabilitySchedule = [
    { day: 1, start: "09:00", end: "12:00" },
    { day: 1, start: "13:00", end: "17:00" },
  ];
  assert.equal(scheduleCovers(schedule, MONDAY_9AM_NPT), true);
  assert.equal(scheduleCovers(schedule, MONDAY_12PM_NPT), false); // 12:00 gap... 12:00 NPT
  const noonNpt = new Date("2026-12-14T06:15:00Z");
  assert.equal(scheduleCovers(schedule, noonNpt), false);
  const afterNoonNpt = new Date("2026-12-14T07:15:00Z"); // 13:00 NPT
  assert.equal(scheduleCovers(schedule, afterNoonNpt), true);
  const fullDay: AvailabilitySchedule = [{ day: 1, start: "00:00", end: "24:00" }];
  assert.equal(scheduleCovers(fullDay, MONDAY_9AM_NPT), true);
  assert.equal(scheduleCovers(fullDay, MONDAY_6PM_NPT), true);
});

test("schedulePermits treats no schedule as unrestricted", () => {
  assert.equal(schedulePermits([], MONDAY_9AM_NPT), true);
  assert.equal(schedulePermits(null, MONDAY_9AM_NPT), true);
  assert.equal(schedulePermits(undefined, MONDAY_9AM_NPT), true);
  assert.equal(schedulePermits(MONDAY_9_TO_17, MONDAY_6PM_NPT), false);
});

test("invalid schedule entries are dropped by normalizeSchedule", () => {
  assert.deepEqual(normalizeSchedule("nope"), []);
  assert.deepEqual(
    normalizeSchedule([
      { day: 1, start: "09:00", end: "17:00" },
      { day: 9, start: "09:00", end: "17:00" },
      { day: 1, start: "17:00", end: "09:00" },
      { day: 1, start: "25:00", end: "26:00" },
      { day: 1, start: "9:00", end: "10:00" }, // padded to 09:00
      "junk",
    ]),
    [
      { day: 1, start: "09:00", end: "17:00" },
      { day: 1, start: "09:00", end: "10:00" },
    ],
  );
});

test("validateSchedule accepts valid windows and rejects invalid ones", () => {
  assert.deepEqual(validateSchedule([{ day: 0, start: "9:00", end: "17:30" }]), [
    { day: 0, start: "09:00", end: "17:30" },
  ]);
  assert.deepEqual(validateSchedule([{ day: 6, start: "00:00", end: "24:00" }]), [
    { day: 6, start: "00:00", end: "24:00" },
  ]);
  assert.deepEqual(validateSchedule([]), []);
  assert.equal(validateSchedule("x"), null);
  assert.deepEqual(
    validateSchedule([{ day: 1, start: "09:00", end: "17:00", extra: 1 }]),
    [{ day: 1, start: "09:00", end: "17:00" }],
  );
  for (const bad of [
    [{ day: -1, start: "09:00", end: "17:00" }],
    [{ day: 7, start: "09:00", end: "17:00" }],
    [{ day: 1.5, start: "09:00", end: "17:00" }],
    [{ day: 1, start: "09:60", end: "17:00" }],
    [{ day: 1, start: "09:00", end: "17:00x" }],
    [{ day: 1, start: "17:00", end: "09:00" }],
    [{ day: 1, start: "09:00", end: "09:00" }],
    [{ day: 1, start: "09:00" }],
    [null],
  ]) {
    assert.equal(validateSchedule(bad), null, JSON.stringify(bad));
  }
});

test("parseScheduleText reads days, ranges and comma-separated windows", () => {
  assert.deepEqual(parseScheduleText("Mon-Fri 09:00-17:00"), [
    { day: 1, start: "09:00", end: "17:00" },
    { day: 2, start: "09:00", end: "17:00" },
    { day: 3, start: "09:00", end: "17:00" },
    { day: 4, start: "09:00", end: "17:00" },
    { day: 5, start: "09:00", end: "17:00" },
  ]);
  assert.deepEqual(parseScheduleText("mon 9:00-12:00, Wednesday 10:00-14:00"), [
    { day: 1, start: "09:00", end: "12:00" },
    { day: 3, start: "10:00", end: "14:00" },
  ]);
  assert.deepEqual(parseScheduleText("Sat-Sun 08:00-10:00"), [
    { day: 0, start: "08:00", end: "10:00" },
    { day: 6, start: "08:00", end: "10:00" },
  ]);
  assert.deepEqual(parseScheduleText("Sunday 09:00-24:00"), [
    { day: 0, start: "09:00", end: "24:00" },
  ]);
  for (const bad of ["", "Mon", "Monday", "Mon 9-17", "Mon 17:00-09:00", "Foo 09:00-17:00", "Mon 09:00-17:00,", "Mon 09:00-17:00 X 09:00-17:00"]) {
    assert.equal(parseScheduleText(bad), null, bad);
  }
});

test("applyScheduleFilter keeps schedule-matching donors", () => {
  const items = [
    { name: "covering", schedule: MONDAY_9_TO_17 },
    { name: "elsewhere", schedule: [{ day: 2, start: "09:00", end: "17:00" }] },
    { name: "evening", schedule: [{ day: 1, start: "18:00", end: "20:00" }] },
    { name: "unrestricted", schedule: [] },
  ];
  const kept = applyScheduleFilter(items, (item) => item.schedule, MONDAY_12PM_NPT);
  assert.deepEqual(
    kept.map((item) => item.name).sort(),
    ["covering", "unrestricted"],
  );
});

test("applyScheduleFilter falls back to everyone when too few match", () => {
  const items = [
    { name: "a", schedule: [{ day: 2, start: "09:00", end: "17:00" }] },
    { name: "b", schedule: [{ day: 3, start: "09:00", end: "17:00" }] },
    { name: "c", schedule: MONDAY_9_TO_17.map((w) => ({ ...w, start: "18:00", end: "20:00" })) },
  ];
  const kept = applyScheduleFilter(items, (item) => item.schedule, MONDAY_12PM_NPT);
  assert.deepEqual(kept, items);

  const none = applyScheduleFilter([], () => [], MONDAY_12PM_NPT);
  assert.deepEqual(none, []);

  const one = [{ name: "only", schedule: [{ day: 2, start: "09:00", end: "17:00" }] }];
  assert.deepEqual(applyScheduleFilter(one, (item) => item.schedule, MONDAY_12PM_NPT), one);
});

test("applyScheduleFilter respects a higher minMatched threshold", () => {
  const items = [
    { name: "a", schedule: MONDAY_9_TO_17 },
    { name: "b", schedule: [{ day: 2, start: "09:00", end: "17:00" }] },
    { name: "c", schedule: [] },
  ];
  // matching would be a + c = 2; require 3 -> fall back
  const kept = applyScheduleFilter(items, (item) => item.schedule, MONDAY_12PM_NPT, 3);
  assert.deepEqual(kept, items);
});

test("web editor round-trip keeps several windows on one day", () => {
  // The bot accepts several windows per day; opening the claim page and
  // saving must not drop every window after the first.
  const schedule = parseScheduleText("Mon 09:00-12:00, Mon 14:00-18:00");
  assert.deepEqual(schedule, [
    { day: 1, start: "09:00", end: "12:00" },
    { day: 1, start: "14:00", end: "18:00" },
  ]);
  const rows = scheduleToRows(schedule);
  assert.equal(rows[1].windows?.length, 2);
  assert.deepEqual(rowsToSchedule(rows), schedule);
  assert.equal(scheduleRowsValid(rows), true);
});

test("web editor keeps an end of 24:00 instead of turning it into 23:59", () => {
  const schedule: AvailabilitySchedule = [
    { day: 0, start: "09:00", end: "24:00" },
  ];
  const rows = scheduleToRows(schedule);
  assert.equal(rows[0].end, "24:00");
  assert.equal(rows[0].windows?.[0].end, "24:00");
  assert.equal(scheduleRowsValid(rows), true);
  assert.deepEqual(rowsToSchedule(rows), schedule);
});

test("editor rows built in the old single-window shape still work", () => {
  const rows = scheduleToRows([]);
  rows[2] = { enabled: true, start: "10:00", end: "24:00" };
  assert.deepEqual(rowsToSchedule(rows), [
    { day: 2, start: "10:00", end: "24:00" },
  ]);
  assert.equal(scheduleRowsValid(rows), true);
  rows[2] = { enabled: false, start: "10:00", end: "24:00" };
  assert.deepEqual(rowsToSchedule(rows), []);
});

test("scheduleRowsValid rejects an invalid second window on a day", () => {
  const rows = scheduleToRows([
    { day: 1, start: "09:00", end: "12:00" },
    { day: 1, start: "14:00", end: "18:00" },
  ]);
  assert.equal(scheduleRowsValid(rows), true);
  rows[1].windows![1].end = "14:00";
  assert.equal(scheduleRowsValid(rows), false);
});

test("formatSchedule renders a readable summary", () => {
  assert.equal(formatSchedule([]), "No schedule set; matching any time.");
  assert.equal(formatSchedule(MONDAY_9_TO_17), "Mon 09:00-17:00");
});

test("formatSchedule localizes the summary for Nepali", () => {
  assert.equal(
    formatSchedule([], "ne"),
    "कुनै समय तालिका सेट छैन; जुनसुकै समय मिलान।",
  );
  assert.equal(formatSchedule(MONDAY_9_TO_17, "ne"), "सोम 09:00-17:00");
});

// --- Donor matching ---------------------------------------------------------

function makeRequest(overrides: Partial<BloodRequest> = {}): BloodRequest {
  return {
    id: "8f0b1f0e-0000-4000-8000-000000000064",
    shortCode: "R64SCHED",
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
    createdAt: MONDAY_9AM_NPT.toISOString(),
    fulfilledAt: null,
    expiresAt: new Date(MONDAY_9AM_NPT.getTime() + 86_400_000).toISOString(),
    ...overrides,
  };
}

async function registerMatchingDonor(phone: string, name: string) {
  return registerDonor({
    name,
    bloodGroup: "O+",
    phone,
    city: "Lalitpur",
    district: "Lalitpur",
    waId: phone,
  });
}

test("listAlertCandidates filters donors by schedule covering request time", async () => {
  clearMemoryStore();
  const request = makeRequest();

  const covering = await registerMatchingDonor("+9779810000001", "Covering");
  const elsewhere = await registerMatchingDonor("+9779810000002", "Elsewhere");
  const evening = await registerMatchingDonor("+9779810000003", "Evening");
  const unrestricted = await registerMatchingDonor("+9779810000004", "Unrestricted");

  await updateDonorAlertPreferences(covering.phone, {
    availabilitySchedule: MONDAY_9_TO_17,
  });
  await updateDonorAlertPreferences(elsewhere.phone, {
    availabilitySchedule: [{ day: 2, start: "09:00", end: "17:00" }],
  });
  await updateDonorAlertPreferences(evening.phone, {
    availabilitySchedule: [{ day: 1, start: "18:00", end: "20:00" }],
  });

  const candidates = await listAlertCandidates(request, 25);
  const phones = new Set(candidates.map((candidate) => candidate.phone));
  assert.ok(phones.has(covering.phone), "schedule-covering donor is included");
  assert.ok(phones.has(unrestricted.phone), "no-schedule donor is included");
  assert.ok(!phones.has(elsewhere.phone), "donor scheduled another day is excluded");
  assert.ok(!phones.has(evening.phone), "donor scheduled another window is excluded");

  const eveningCandidates = await listAlertCandidates(
    makeRequest({ createdAt: MONDAY_6PM_NPT.toISOString() }),
    25,
  );
  const eveningPhones = new Set(eveningCandidates.map((candidate) => candidate.phone));
  assert.ok(!eveningPhones.has(covering.phone));
  assert.ok(eveningPhones.has(evening.phone));
});

test("listAlertCandidates falls back to all compatible donors when too few match", async () => {
  clearMemoryStore();
  const request = makeRequest();

  const a = await registerMatchingDonor("+9779810000011", "A");
  const b = await registerMatchingDonor("+9779810000012", "B");
  const c = await registerMatchingDonor("+9779810000013", "C");

  await updateDonorAlertPreferences(a.phone, {
    availabilitySchedule: [{ day: 2, start: "09:00", end: "17:00" }],
  });
  await updateDonorAlertPreferences(b.phone, {
    availabilitySchedule: [{ day: 3, start: "09:00", end: "17:00" }],
  });
  await updateDonorAlertPreferences(c.phone, {
    availabilitySchedule: [{ day: 1, start: "18:00", end: "20:00" }],
  });

  const candidates = await listAlertCandidates(request, 25);
  const phones = new Set(candidates.map((candidate) => candidate.phone));
  assert.ok(phones.has(a.phone));
  assert.ok(phones.has(b.phone));
  assert.ok(phones.has(c.phone));
});

test("schedule restrictions never override other matching rules or the unavailable toggle", async () => {
  clearMemoryStore();
  const request = makeRequest();

  const paused = await registerMatchingDonor("+9779810000021", "Paused");
  await updateDonorAlertPreferences(paused.phone, {
    availabilitySchedule: MONDAY_9_TO_17,
    isAvailable: false,
  });

  const matching = await registerMatchingDonor("+9779810000022", "Matching");
  await updateDonorAlertPreferences(matching.phone, {
    availabilitySchedule: MONDAY_9_TO_17,
  });

  const candidates = await listAlertCandidates(request, 25);
  const phones = new Set(candidates.map((candidate) => candidate.phone));
  assert.ok(!phones.has(paused.phone), "is_available=false donors stay excluded");
  assert.ok(phones.has(matching.phone));
});

// --- Update flows -----------------------------------------------------------

test("donor schedule can be updated and read back, with last-updated set", async () => {
  clearMemoryStore();
  const donor = await registerMatchingDonor("+9779810000031", "Scheduler");
  assert.deepEqual(donor.availabilitySchedule ?? [], []);

  const schedule: AvailabilitySchedule = [
    { day: 1, start: "09:00", end: "12:00" },
    { day: 3, start: "10:00", end: "14:00" },
  ];
  const before = Date.now();
  const updated = await updateDonorAlertPreferences(donor.phone, {
    availabilitySchedule: schedule,
  });
  assert.deepEqual(updated?.availabilitySchedule, schedule);
  assert.ok(updated?.availabilityUpdatedAt);
  assert.ok(Date.parse(updated?.availabilityUpdatedAt ?? "") >= before - 1000);

  const cleared = await updateDonorAlertPreferences(donor.phone, {
    availabilitySchedule: [],
  });
  assert.deepEqual(cleared?.availabilitySchedule, []);
  assert.ok(cleared?.availabilityUpdatedAt);
});

test("WhatsApp/Telegram SCHEDULE command sets, shows and clears a schedule", async () => {
  clearMemoryStore();
  const phone = "+9779810000041";
  await registerMatchingDonor(phone, "Bot Donor");

  const setResult = await handleIncomingMessage(
    phone,
    "SCHEDULE Mon-Fri 09:00-17:00",
    "https://ragat.live",
  );
  assert.match(setResult.replies.join(" "), /Schedule saved/);
  assert.match(setResult.replies.join(" "), /Mon 09:00-17:00/);

  const donor = await (
    await import("../src/server/db")
  ).getDonorByPhone(phone);
  assert.ok(donor?.availabilitySchedule);
  assert.equal(donor.availabilitySchedule.length, 5);
  assert.deepEqual(donor.availabilitySchedule[0], {
    day: 1,
    start: "09:00",
    end: "17:00",
  });
  assert.ok(donor.availabilityUpdatedAt);

  const showResult = await handleIncomingMessage(phone, "SCHEDULE SHOW", "https://ragat.live");
  assert.match(showResult.replies.join(" "), /Mon 09:00-17:00/);

  const badResult = await handleIncomingMessage(phone, "SCHEDULE Mon 99:00-99:99", "https://ragat.live");
  assert.match(badResult.replies.join(" "), /Could not read that schedule/);

  const clearResult = await handleIncomingMessage(phone, "SCHEDULE CLEAR", "https://ragat.live");
  assert.match(clearResult.replies.join(" "), /Schedule cleared/);
  const after = await (await import("../src/server/db")).getDonorByPhone(phone);
  assert.deepEqual(after?.availabilitySchedule ?? [], []);
});

test("Nepali SCHEDULE replies use the Nepali summary and day names", async () => {
  clearMemoryStore();
  const phone = "+9779810000042";
  await registerMatchingDonor(phone, "Nepali Bot Donor");
  const origin = "https://ragat.live";

  // No schedule yet: the summary itself must be Nepali, not English.
  const showEmpty = await handleIncomingMessage(
    phone,
    "SCHEDULE SHOW",
    origin,
    null,
    "WHATSAPP",
    "ne",
  );
  const showEmptyText = showEmpty.replies.join(" ");
  assert.match(showEmptyText, /कुनै समय तालिका सेट छैन; जुनसुकै समय मिलान।/);
  assert.doesNotMatch(showEmptyText, /No schedule set/);

  const setResult = await handleIncomingMessage(
    phone,
    "SCHEDULE Mon-Fri 09:00-17:00",
    origin,
    null,
    "WHATSAPP",
    "ne",
  );
  const setText = setResult.replies.join(" ");
  assert.match(setText, /समय तालिका सुरक्षित:/);
  assert.match(setText, /सोम 09:00-17:00/);
  assert.match(setText, /शुक्र 09:00-17:00/);
  assert.doesNotMatch(setText, /Mon 09:00-17:00/);

  const showResult = await handleIncomingMessage(
    phone,
    "SCHEDULE SHOW",
    origin,
    null,
    "WHATSAPP",
    "ne",
  );
  const showText = showResult.replies.join(" ");
  assert.match(showText, /हालको समय तालिका:.*सोम 09:00-17:00/);
  assert.doesNotMatch(showText, /Mon 09:00-17:00/);

  const clearResult = await handleIncomingMessage(
    phone,
    "SCHEDULE CLEAR",
    origin,
    null,
    "WHATSAPP",
    "ne",
  );
  const clearText = clearResult.replies.join(" ");
  assert.match(clearText, /समय सीमा हटाइयो। जुनसुकै समय मिलान।/);
  assert.doesNotMatch(clearText, /Schedule cleared/);
  const after = await (await import("../src/server/db")).getDonorByPhone(phone);
  assert.deepEqual(after?.availabilitySchedule ?? [], []);
});

test("web PATCH accepts availabilitySchedule and rejects invalid windows", async () => {
  clearMemoryStore();
  const phone = "9810000051";
  const { POST } = await import("../src/app/api/donors/route");
  const createRes = await POST(
    new Request("http://localhost:3000/api/donors", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.51" },
      body: JSON.stringify({
        name: "Web Donor",
        contactPhone: phone,
        bloodGroup: "O+",
        district: "Kathmandu",
      }),
    }),
  );
  assert.equal(createRes.status, 201);
  process.env.ALERT_SIGNING_SECRET = "test-availability-device-secret";
  const donor = await getDonorByPhone(normalizePhone(phone) ?? phone);
  assert.ok(donor);
  const token = signDonorDeviceToken(donor.id, donor.phone);
  assert.ok(token);
  const cookie = `${DONOR_DEVICE_COOKIE}=${token}`;

  const patchRes = await PATCH(
    new Request("http://localhost:3000/api/donors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.52",
        cookie,
      },
      body: JSON.stringify({
        contactPhone: phone,
        availabilitySchedule: [
          { day: 1, start: "09:00", end: "17:00" },
          { day: 5, start: "10:00", end: "14:00" },
        ],
      }),
    }),
  );
  assert.equal(patchRes.status, 200);
  const patchData = (await patchRes.json()) as {
    donor?: { availabilitySchedule?: AvailabilitySchedule; availabilityUpdatedAt?: string | null };
  };
  assert.deepEqual(patchData.donor?.availabilitySchedule, [
    { day: 1, start: "09:00", end: "17:00" },
    { day: 5, start: "10:00", end: "14:00" },
  ]);
  assert.ok(patchData.donor?.availabilityUpdatedAt);

  const invalidRes = await PATCH(
    new Request("http://localhost:3000/api/donors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.53",
        cookie,
      },
      body: JSON.stringify({
        contactPhone: phone,
        availabilitySchedule: [{ day: 1, start: "17:00", end: "09:00" }],
      }),
    }),
  );
  assert.equal(invalidRes.status, 400);
  const invalidData = (await invalidRes.json()) as { error?: string };
  assert.equal(invalidData.error, "Choose valid weekly schedule windows.");
  // The Nepali UI translates this server error via SERVER_TRANSLATIONS.
  assert.equal(
    translateServerMessage("ne", invalidData.error ?? ""),
    "मान्य साप्ताहिक समय तालिका छान्नुहोस्।",
  );
});
