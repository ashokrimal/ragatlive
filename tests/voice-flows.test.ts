import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  changedVoiceFields,
  fillRequestFieldsFromSpeech,
  type VoiceRequestFields,
} from "../src/features/voice/voice-fields";

const EMPTY: VoiceRequestFields = {
  bloodGroup: "",
  component: "WHOLE_BLOOD",
  unitsNeeded: 1,
  urgency: "NORMAL",
  district: "",
  city: "",
  hospitalName: "",
  contactPhone: "",
  patientName: "",
};

function read(...parts: string[]) {
  return readFile(path.join(process.cwd(), ...parts), "utf8");
}

test("voice fields fill a request from an English sentence", () => {
  const filled = fillRequestFieldsFromSpeech(
    EMPTY,
    "O+ urgent 2 units at Lumbini Hospital Butwal 9812345678",
  );
  assert.equal(filled.bloodGroup, "O+");
  assert.equal(filled.unitsNeeded, 2);
  assert.equal(filled.urgency, "URGENT");
  assert.equal(filled.hospitalName, "Lumbini Hospital");
  assert.equal(filled.district, "Rupandehi");
  assert.equal(filled.city, "Butwal");
  assert.equal(filled.contactPhone, "9812345678");
});

test("voice fields fill a request from a Nepali sentence", () => {
  const filled = fillRequestFieldsFromSpeech(
    EMPTY,
    "ए पोजिटिभ जरुरी ३ युनिट पोखरा अस्पताल ९८१२३४५६७८",
  );
  assert.equal(filled.bloodGroup, "A+");
  assert.equal(filled.unitsNeeded, 3);
  assert.equal(filled.district, "Kaski");
  assert.equal(filled.contactPhone, "9812345678");
});

test("voice fields keep earlier values when the transcript leaves them out", () => {
  const previous: VoiceRequestFields = {
    ...EMPTY,
    bloodGroup: "B-",
    district: "Kathmandu",
    city: "Kathmandu",
    hospitalName: "Bir Hospital",
    contactPhone: "9800000000",
  };
  const filled = fillRequestFieldsFromSpeech(previous, "critical icu");
  assert.equal(filled.bloodGroup, "B-");
  assert.equal(filled.district, "Kathmandu");
  assert.equal(filled.hospitalName, "Bir Hospital");
  assert.equal(filled.contactPhone, "9800000000");
  assert.equal(filled.urgency, "CRITICAL");
});

test("voice button uses speech recognition, visible labels, and a live region", async () => {
  const source = await read("src/components/VoiceButton.tsx");
  assert.match(source, /SpeechRecognition/);
  assert.match(source, /lang === "ne" \? "ne-NP" : "en-US"/);
  assert.match(source, /role="status"/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /<Mic[^>]*aria-hidden/);
  assert.match(source, /t\.requestForm\.voiceStart/);
  assert.match(source, /t\.requestForm\.voiceListening/);
  assert.match(source, /r\.start/);
  assert.match(source, /r\.listening/);
});

test("voice fields report what changed for confirmation", () => {
  const filled = fillRequestFieldsFromSpeech(
    EMPTY,
    "O+ urgent 2 units at Lumbini Hospital Butwal 9812345678",
  );
  const changed = changedVoiceFields(EMPTY, filled);
  assert.deepEqual(changed.sort(), [
    "bloodGroup",
    "city",
    "contactPhone",
    "district",
    "hospitalName",
    "unitsNeeded",
    "urgency",
  ]);
  assert.deepEqual(changedVoiceFields(filled, filled), []);
});

test("request form offers voice intake before the manual fields", async () => {
  const source = await read("src/components/RequestForm.tsx");
  assert.match(source, /<VoiceButton/);
  assert.match(source, /updateVoiceFields/);
  assert.match(source, /changedVoiceFields\(form, next\)/);
  assert.ok(source.indexOf("<VoiceButton") < source.indexOf("t.requestForm.step1"));
});

test("voice-filled fields require confirmation before posting", async () => {
  const source = await read("src/components/RequestForm.tsx");
  assert.match(source, /t\.requestForm\.voiceConfirmTitle/);
  assert.match(source, /t\.requestForm\.voiceConfirmBody/);
  assert.match(source, /onClick=\{confirmVoiceFields\}/);
  assert.match(source, /onClick=\{editVoiceFields\}/);
  assert.match(source, /t\.requestForm\.voiceConfirmed/);
  assert.match(source, /t\.requestForm\.voiceConfirmFirst/);
  assert.match(source, /role="status"/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /disabled=\{submitting \|\| voicePending\.length > 0\}/);
  assert.match(source, /if \(voicePending\.length > 0\) setVoicePending\(\[\]\)/);
});

test("icon-only controls include text labels for assistive technology", async () => {
  const checks: Array<[string, RegExp[]]> = [
    [
      "src/components/RequestForm.tsx",
      [/sr-only\">\{t\.requestForm\.unitsDecrease\}/, /sr-only\">\{t\.requestForm\.unitsIncrease\}/],
    ],
    [
      "src/components/RequestCard.tsx",
      [/sr-only\">/, /t\.card\.copyLink/],
    ],
    [
      "src/components/SiteHeader.tsx",
      [/sr-only\">/, /t\.nav\.openMenu/],
    ],
    [
      "src/components/ChatBot.tsx",
      [/sr-only\">\{chat\.close\}/, /sr-only\">\{chat\.send\}/, /sr-only\">\{open \? chat\.close : chat\.open\}/],
    ],
  ];
  for (const [file, patterns] of checks) {
    const source = await read(file);
    for (const pattern of patterns) {
      assert.match(source, pattern, `${file} is missing ${pattern}`);
    }
  }
});
