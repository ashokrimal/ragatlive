import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test, { beforeEach } from "node:test";

import { createBloodRequest } from "../src/features/requests/service";
import { requestInputSchema } from "../src/features/requests/schema";
import { parseMessage } from "../src/features/whatsapp/parser";
import { buildAlertParams } from "../src/server/alerts";
import { getRequestByCode } from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";
import { dictionaries } from "../src/shared/i18n";
import { buildShareMessage } from "../src/shared/share";
import { telegramAlertText } from "../src/features/telegram/alerts";
import { discordAlertText } from "../src/features/discord/alerts";
import type { BloodRequest } from "../src/shared/types";

beforeEach(() => {
  resetRateLimitClient();
});

const web = { channel: "WEB" as const, origin: "https://ragatlive.test", ip: "203.0.113.9" };

function input(overrides: Record<string, unknown> = {}) {
  return {
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    district: "Kathmandu",
    contactPhone: "9800000801",
    ...overrides,
  };
}

const plateletsRequest: BloodRequest = {
  id: "8f0b1f0e-0000-4000-8000-000000000458",
  shortCode: "R458",
  bloodGroup: "O+",
  component: "PLATELETS",
  unitsNeeded: 2,
  urgency: "URGENT",
  patientName: null,
  hospitalName: "Bir Hospital",
  city: "Kathmandu",
  district: "Kathmandu",
  contactPhone: "+9779800000801",
  requesterWaId: "+9779800000801",
  status: "ACTIVE",
  source: "WEB",
  notes: null,
  createdAt: new Date().toISOString(),
  fulfilledAt: null,
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
};

test("a request defaults to whole blood", async () => {
  const parsed = requestInputSchema.parse(input());
  assert.equal(parsed.component, "WHOLE_BLOOD");

  const outcome = await createBloodRequest(input(), web);
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.request.component, "WHOLE_BLOOD");

  const stored = await getRequestByCode(outcome.request.shortCode);
  assert.equal(stored?.component, "WHOLE_BLOOD");
});

test("a platelets request stores the component", async () => {
  const outcome = await createBloodRequest(
    input({ component: "PLATELETS", contactPhone: "9800000802" }),
    web,
  );
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.request.component, "PLATELETS");

  const stored = await getRequestByCode(outcome.request.shortCode);
  assert.equal(stored?.component, "PLATELETS");
});

test("plasma is accepted and unknown components are rejected", async () => {
  const plasma = await createBloodRequest(
    input({ component: "PLASMA", contactPhone: "9800000803" }),
    web,
  );
  assert.equal(plasma.ok, true);

  const bad = await createBloodRequest(
    input({ component: "BONE_MARROW", contactPhone: "9800000804" }),
    web,
  );
  assert.equal(bad.ok, false);
  if (bad.ok) return;
  assert.equal(bad.reason, "invalid");
  if (bad.reason !== "invalid") return;
  assert.ok(bad.fieldErrors.component);
});

test("shared text, card and alerts name platelets", () => {
  const share = buildShareMessage(plateletsRequest, "https://ragat.live");
  assert.match(share, /O\+ platelets needed/);
  assert.doesNotMatch(share, /O\+ blood needed/);

  const params = buildAlertParams(plateletsRequest, "https://ragat.live");
  assert.equal(params[1], "2 units of platelets");

  const telegram = telegramAlertText(plateletsRequest, "https://ragat.live");
  assert.match(telegram, /O\+ · 2 units of platelets needed/);

  const discord = discordAlertText(plateletsRequest, "https://ragat.live");
  assert.match(discord, /O\+ · 2 units of platelets needed/);
});

test("whole blood keeps the old text", () => {
  const share = buildShareMessage(
    { ...plateletsRequest, component: "WHOLE_BLOOD" },
    "https://ragat.live",
  );
  assert.match(share, /O\+ blood needed/);
  assert.equal(
    buildAlertParams(
      { ...plateletsRequest, component: "WHOLE_BLOOD" },
      "https://ragat.live",
    )[1],
    "2 units",
  );
});

test("the WhatsApp parser reads platelets and plasma from a message", () => {
  assert.equal(parseMessage("O+ platelets needed at Bir Hospital Kathmandu").component, "PLATELETS");
  assert.equal(parseMessage("A+ plasma needed at Bir Hospital Kathmandu").component, "PLASMA");
  assert.equal(parseMessage("O+ blood needed at Bir Hospital Kathmandu").component, "WHOLE_BLOOD");
});

test("the form, card and locales carry the component text", async () => {
  const read = (file: string) =>
    readFile(path.join(process.cwd(), file), "utf8");
  const form = await read("src/components/RequestForm.tsx");
  assert.match(form, /BLOOD_COMPONENTS/);
  assert.match(form, /t\.requestForm\.componentLabel/);
  assert.match(form, /bloodComponentLabel\(t, component\)/);

  const card = await read("src/components/RequestCard.tsx");
  assert.match(card, /t\.card\.shareActiveComponent/);
  assert.match(card, /bloodComponentLabel\(t, request\.component\)/);

  for (const lang of ["en", "ne"] as const) {
    const dict = dictionaries[lang];
    assert.ok(dict.bloodComponent.wholeBlood.trim().length > 0);
    assert.ok(dict.bloodComponent.platelets.trim().length > 0);
    assert.ok(dict.bloodComponent.plasma.trim().length > 0);
    assert.ok(dict.card.shareActiveComponent.includes("{component}"));
  }
});
