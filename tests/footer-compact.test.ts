import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { localeSources } from "../src/shared/i18n";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the footer tagline is one short line in English and Nepali", () => {
  for (const value of [localeSources.en.home?.footerTagline, localeSources.ne.home?.footerTagline]) {
    const text = String(value ?? "");
    assert.ok(text.length > 0, "footer tagline missing");
    assert.ok(text.length <= 70, `footer tagline is ${text.length} characters`);
    assert.doesNotMatch(text, /\n/);
    assert.doesNotMatch(text, /—/);
  }
  assert.equal(
    localeSources.en.home?.footerTagline,
    "Zero-login emergency blood coordination for Nepal.",
  );
  assert.match(String(localeSources.ne.home?.footerTagline), /समन्वय/);
});

test("the footer keeps the tagline, links and privacy note", async () => {
  const footer = await read("src/components/SiteFooter.tsx");
  assert.match(footer, /t\.home\.footerTagline/);
  assert.match(footer, /t\.home\.footerPrivacyNote/);
  assert.match(footer, /t\.nav\.liveBoard/);
  assert.match(footer, /t\.board\.postARequest/);
  assert.match(footer, /t\.nav\.support/);
  assert.match(footer, /href="\/limitations"/);
  assert.match(footer, /href="\/privacy-policy"/);
});

test("the footer uses tighter spacing on a phone", async () => {
  const footer = await read("src/components/SiteFooter.tsx");
  assert.match(footer, /className="mx-auto grid max-w-6xl gap-8 px-4 py-8/);
  assert.match(footer, /md:gap-10 md:py-12/);
});
