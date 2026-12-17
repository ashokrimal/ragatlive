import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { dictionaries } from "../src/shared/i18n";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the request page shows an emergency fallback before the form", async () => {
  const note = await read("src/components/EmergencyFallbackNote.tsx");
  assert.match(note, /href="tel:102"/);
  assert.match(note, /href="\/blood-banks"/);
  assert.match(note, /t\.requestPage/);
  assert.match(note, /emergencyNote/);
  assert.match(note, /emergencyCall/);
  assert.match(note, /emergencyBloodBanks/);
  assert.doesNotMatch(note, /This site helps find donors/);

  const hero = await read("src/components/RequestHero.tsx");
  assert.match(hero, /<EmergencyFallbackNote/);

  const page = await read("src/app/request/page.tsx");
  const heroAt = page.indexOf("<RequestHero");
  const formAt = page.indexOf("<RequestForm");
  assert.ok(
    heroAt !== -1 && formAt !== -1 && heroAt < formAt,
    "the fallback must render above the request form",
  );

  const status = await read("src/components/RequestStatusView.tsx");
  assert.match(status, /<EmergencyFallbackNote/);
});

test("English and Nepali both have the emergency fallback text", () => {
  for (const lang of ["en", "ne"] as const) {
    const page = dictionaries[lang].requestPage;
    assert.ok(page.emergencyTitle.trim().length > 0, `${lang} emergencyTitle missing`);
    assert.ok(page.emergencyNote.trim().length > 0, `${lang} emergencyNote missing`);
    assert.ok(page.emergencyCall.trim().length > 0, `${lang} emergencyCall missing`);
    assert.ok(
      page.emergencyBloodBanks.trim().length > 0,
      `${lang} emergencyBloodBanks missing`,
    );
  }
  assert.notEqual(
    dictionaries.en.requestPage.emergencyNote,
    dictionaries.ne.requestPage.emergencyNote,
  );
});
