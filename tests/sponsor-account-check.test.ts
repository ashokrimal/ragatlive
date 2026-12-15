import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { DIRECT_SPONSORS } from "../src/shared/direct-sponsors";
import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

const ROOT = process.cwd();

async function read(relativePath: string) {
  return readFile(path.join(ROOT, relativePath), "utf8");
}

function textOf(dict: unknown, key: string) {
  return (dict as Record<string, unknown>)[key];
}

test("the account-name check text fills in the holder in English and Nepali", () => {
  for (const dict of [en.support, ne.support, en.sponsorPoster, ne.sponsorPoster]) {
    const text = textOf(dict, "accountCheck");
    assert.equal(typeof text, "string");
    assert.match(String(text), /\{name\}/);
  }
  assert.match(String(textOf(en.support, "accountCheck")), /before you confirm/);
});

test("the check wording on the support page and poster is the same", () => {
  assert.equal(textOf(en.support, "accountCheck"), textOf(en.sponsorPoster, "accountCheck"));
  assert.equal(textOf(ne.support, "accountCheck"), textOf(ne.sponsorPoster, "accountCheck"));
});

test("every shown sponsor has a holder for the check to print", () => {
  const shown = DIRECT_SPONSORS.filter((item) => !item.hidden);
  assert.ok(shown.length > 0, "no sponsor card is shown");
  for (const item of shown) {
    assert.ok(item.holder, `${item.name} has no holder for the check`);
  }
});

test("the support page prints the check next to each number from holder", async () => {
  const source = await read("src/components/SupportPageClient.tsx");
  assert.match(source, /s\.accountCheck\.replace\(\s*"\{name\}",\s*item\.holder/);
  assert.match(source, /href="#qr-safety"/);
  assert.match(source, /id="qr-safety"/);
  assert.match(source, /href="#direct-sponsor"/);
  // The holder name must come from the data, not be typed in the component.
  assert.doesNotMatch(source, /Ashok Rimal/);
});

test("the poster prints the check from holder, not a typed name", async () => {
  const source = await read("src/app/sponsor-poster/page.tsx");
  assert.match(source, /en\.accountCheck\.replace\("\{name\}", item\.holder\)/);
  assert.match(source, /ne\.accountCheck\.replace\("\{name\}", item\.holder\)/);
  assert.doesNotMatch(source, /Ashok Rimal/);
});
