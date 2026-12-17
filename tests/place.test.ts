import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { formatPlace } from "../src/shared/place";
import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

test("a city with the same name as its district is shown once", () => {
  assert.equal(formatPlace("Kathmandu", "Kathmandu"), "Kathmandu");
  assert.equal(formatPlace("kathmandu", "Kathmandu"), "kathmandu");
  assert.equal(formatPlace("Butwal", "Rupandehi"), "Butwal, Rupandehi");
  assert.equal(formatPlace("", "Kaski"), "Kaski");
  assert.equal(formatPlace("Pokhara", ""), "Pokhara");
});

test("the share text uses the place field, not a repeated city and district", () => {
  for (const dict of [en.card, ne.card]) {
    const text = (dict as Record<string, unknown>).shareActive;
    assert.equal(typeof text, "string");
    assert.match(String(text), /\{place\}/);
    assert.doesNotMatch(String(text), /\{city\} \(\{district\}\)/);
  }
});

test("the request card prints the place through formatPlace", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/RequestCard.tsx"),
    "utf8",
  );
  assert.match(source, /formatPlace\(request\.city, request\.district\)/);
  assert.doesNotMatch(source, /\{request\.city\}, \{request\.district\}/);
});

test("the home spotlight and shared message use formatPlace", async () => {
  for (const file of ["src/components/HomeSections.tsx", "src/shared/share.ts"]) {
    const source = await readFile(path.join(process.cwd(), file), "utf8");
    assert.match(source, /formatPlace\(/, `${file} should use formatPlace`);
  }
});

test("a place does not repeat a district that is already in the address", () => {
  assert.equal(
    formatPlace("Bharatpur, Chitwan", "Chitwan"),
    "Bharatpur, Chitwan",
  );
  assert.equal(formatPlace("Soalteemode, Kathmandu", "Kathmandu"), "Soalteemode, Kathmandu");
  assert.equal(formatPlace("Amarpath, Butwal-6", "Rupandehi"), "Amarpath, Butwal-6, Rupandehi");
});

test("the blood bank card prints the place through formatPlace", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/BloodBankDirectory.tsx"),
    "utf8",
  );
  assert.match(source, /formatPlace\(bank\.address, bank\.district\)/);
  assert.doesNotMatch(source, /\{bank\.address\}, \{bank\.district\}/);
});
