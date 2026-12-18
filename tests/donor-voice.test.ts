import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { fillDonorFieldsFromSpeech } from "../src/features/voice/donor-fields";
import { speakText } from "../src/features/voice/speech";
import { dictionaries } from "../src/shared/i18n";

const EMPTY = {
  name: "",
  phone: "",
  bloodGroup: "" as const,
  district: "",
  city: "",
};

async function read(...parts: string[]) {
  return readFile(path.join(process.cwd(), ...parts), "utf8");
}

test("donor voice fields fill name, group, district and phone", () => {
  const filled = fillDonorFieldsFromSpeech(
    EMPTY,
    "My name is Ram Bahadur, O positive, Kathmandu, 9812345678",
  );
  assert.equal(filled.name, "Ram Bahadur");
  assert.equal(filled.bloodGroup, "O+");
  assert.equal(filled.district, "Kathmandu");
  assert.equal(filled.city, "Kathmandu");
  assert.equal(filled.phone, "9812345678");
});

test("donor voice fields accept Nepali speech and keep untouched values", () => {
  const previous = {
    name: "Sita",
    phone: "9800000000",
    bloodGroup: "A-" as const,
    district: "Kaski",
    city: "Pokhara",
  };
  const filled = fillDonorFieldsFromSpeech(
    previous,
    "मेरो नाम गीता, बी पोजिटिभ, पोखरा, ९८१२३४५६७८",
  );
  assert.equal(filled.name, "गीता");
  assert.equal(filled.bloodGroup, "B+");
  assert.equal(filled.district, "Kaski");
  assert.equal(filled.city, "Pokhara");
  assert.equal(filled.phone, "9812345678");
  assert.deepEqual(fillDonorFieldsFromSpeech(previous, "hello"), previous);
});

test("speech read-back fails cleanly when the browser has no synthesizer", () => {
  assert.equal(speakText("Name: Ram", "en"), false);
  assert.equal(speakText("", "ne"), false);
});

test("donor form wires voice input, read-back and live status", async () => {
  const form = await read("src/components/DonorForm.tsx");
  assert.match(form, /<VoiceButton/);
  assert.match(form, /fillDonorFieldsFromSpeech/);
  assert.match(form, /speakText\(readbackText, lang\)/);
  assert.match(form, /t\.donorForm\.voiceReadAloud/);
  assert.match(form, /t\.donorForm\.voiceReadback/);
  assert.match(form, /role="status"/);
  assert.match(form, /aria-live="polite"/);
  assert.match(form, /Volume2[^>]*aria-hidden/);
});

test("English and Nepali have donor voice text", () => {
  for (const lang of ["en", "ne"] as const) {
    const donor = dictionaries[lang].donorForm;
    assert.ok(donor.voiceTitle.trim().length > 0, `${lang} title missing`);
    assert.ok(donor.voiceHelp.trim().length > 0, `${lang} help missing`);
    assert.ok(donor.voiceStart.trim().length > 0, `${lang} start missing`);
    assert.ok(donor.voiceListening.trim().length > 0, `${lang} listening missing`);
    assert.ok(donor.voiceDone.trim().length > 0, `${lang} done missing`);
    assert.ok(donor.voiceReadAloud.trim().length > 0, `${lang} read aloud missing`);
    assert.ok(donor.voiceReadback.includes("{name}"), `${lang} readback missing`);
    assert.ok(donor.voiceSpeakUnavailable.trim().length > 0, `${lang} unavailable missing`);
  }
});
