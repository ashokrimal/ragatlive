import assert from "node:assert/strict";
import test from "node:test";
import { parseWhatsAppMessage } from "../src/lib/ai/parseWhatsAppMessage";

test("trilingual parser uses deterministic fallback when Gemini is not configured", async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const english = await parseWhatsAppMessage("O+ blood needed at Lumbini Hospital Butwal urgent");
    assert.equal(english.intent, "CREATE_REQUEST");
    assert.equal(english.bloodGroup, "O+");
    assert.equal(english.replyLanguage, "en");

    const romanized = await parseWhatsAppMessage("Butwal Lumbini hospital ma O pos ragat chahiyo urgent");
    assert.equal(romanized.intent, "CREATE_REQUEST");
    assert.equal(romanized.bloodGroup, "O+");
    assert.equal(romanized.cityOrDistrict, "Butwal");
    assert.equal(romanized.replyLanguage, "ne");
    assert.equal(romanized.hospital, "Lumbini Provincial Hospital");

    const nepali = await parseWhatsAppMessage("काठमाडौंमा ओ नेगेटिभ रगत चाहियो");
    assert.equal(nepali.intent, "CREATE_REQUEST");
    assert.equal(nepali.bloodGroup, "O-");
    assert.equal(nepali.replyLanguage, "ne");

    const alternateButwal = await parseWhatsAppMessage("बटुवलमा ओ पोजिटिभ रगत चाहियो");
    assert.equal(alternateButwal.intent, "CREATE_REQUEST");
    assert.equal(alternateButwal.bloodGroup, "O+");
    assert.equal(alternateButwal.cityOrDistrict, "Butwal");
  } finally {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});

test("parser recognizes fulfillment, donation and donor alert commands", async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    assert.equal((await parseWhatsAppMessage("ragat bhetiyo")).intent, "MARK_FULFILLED");
    assert.equal((await parseWhatsAppMessage("donated")).intent, "LOG_DONATION");
    assert.equal((await parseWhatsAppMessage("pause alerts")).intent, "PAUSE_DONOR");
    assert.equal((await parseWhatsAppMessage("resume alerts")).intent, "RESUME_DONOR");
  } finally {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});
