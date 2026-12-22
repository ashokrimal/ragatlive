import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  distanceKmIfKnown,
  formatPlace,
  hasCoordinates,
} from "../src/shared/place";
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

test("a community bank without coordinates gets no distance", () => {
  const origin = { lat: 27.7172, lng: 85.324 };
  const seed = { lat: 27.671, lng: 85.4298 };
  const community = { lat: 0, lng: 0 };

  assert.equal(hasCoordinates(community), false);
  assert.equal(distanceKmIfKnown(origin, community), Number.POSITIVE_INFINITY);
  assert.equal(distanceKmIfKnown(null, seed), Number.POSITIVE_INFINITY);

  const distance = distanceKmIfKnown(origin, seed);
  assert.ok(distance > 5 && distance < 20, `unexpected distance ${distance}`);
});

test("both blood bank lists use the shared coordinate guard", async () => {
  for (const file of [
    "src/components/NearbyBloodBanks.tsx",
    "src/components/BloodBankDirectory.tsx",
  ]) {
    const source = await readFile(path.join(process.cwd(), file), "utf8");
    assert.match(
      source,
      /distanceKmIfKnown\(origin, bank\)/,
      `${file} should use distanceKmIfKnown`,
    );
  }
});

test("the blood bank card prints the place through formatPlace", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/BloodBankDirectory.tsx"),
    "utf8",
  );
  assert.match(source, /formatPlace\(bank\.address, bank\.district\)/);
  assert.doesNotMatch(source, /\{bank\.address\}, \{bank\.district\}/);
});
