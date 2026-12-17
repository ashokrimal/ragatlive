import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { dictionaries } from "../src/shared/i18n";

async function readCard(): Promise<string> {
  return readFile(path.join(process.cwd(), "src/components/RequestCard.tsx"), "utf8");
}

test("the request card hides the source and short code from the face", async () => {
  const card = await readCard();
  assert.doesNotMatch(card, /request\.source/);
  assert.doesNotMatch(card, /t\.card\.web/);
  assert.doesNotMatch(card, /t\.card\.whatsapp/);
  assert.doesNotMatch(card, /font-mono[^"]*">\s*\{request\.shortCode\}/);
  assert.doesNotMatch(card, /<span[^>]*>\s*\{request\.shortCode\}\s*<\/span>/);
});

test("the request card keeps urgency and time ago visible", async () => {
  const card = await readCard();
  assert.match(card, /<UrgencyPill urgency=\{request\.urgency\} \/>/);
  assert.match(card, /relativeTime\(lang, request\.createdAt, now, t\)/);
});

test("the request card has a one-tap donate link and a labelled share action", async () => {
  const card = await readCard();
  assert.match(card, /href=\{path\}/);
  assert.match(card, /\{t\.card\.canDonate\}/);
  assert.match(card, /\{t\.card\.share\}/);
  assert.doesNotMatch(card, /hidden sm:inline\">\{t\.card\.share\}/);
  assert.match(card, /waShareLink\(shareText\)/);
  assert.match(card, /tel:\$\{request\.contactPhone/);
});

test("the donate and share labels exist in English and Nepali", () => {
  for (const lang of ["en", "ne"] as const) {
    const card = dictionaries[lang].card;
    assert.ok(card.canDonate.trim().length > 0, `${lang} canDonate is empty`);
    assert.ok(card.share.trim().length > 0, `${lang} share is empty`);
  }
  assert.equal(dictionaries.en.card.canDonate, "I can donate");
  assert.equal(dictionaries.ne.card.canDonate, "म दान गर्न सक्छु");
});
