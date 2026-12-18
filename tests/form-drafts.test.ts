import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  DRAFT_KEYS,
  DRAFT_TTL_MS,
  clearFormDraft,
  loadFormDraft,
  pickDraftFields,
  saveFormDraft,
} from "../src/features/forms/draft";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
    dump: () => new Map(map),
  };
}

async function read(...parts: string[]) {
  return readFile(path.join(process.cwd(), ...parts), "utf8");
}

test("draft round-trips and clears", () => {
  const storage = memoryStorage();
  saveFormDraft(storage, DRAFT_KEYS.request, { bloodGroup: "O+", notes: "test" }, 1000);
  const loaded = loadFormDraft<{ bloodGroup: string; notes: string }>(
    storage,
    DRAFT_KEYS.request,
    2000,
  );
  assert.deepEqual(loaded, {
    data: { bloodGroup: "O+", notes: "test" },
    savedAt: 1000,
  });
  clearFormDraft(storage, DRAFT_KEYS.request);
  assert.equal(loadFormDraft(storage, DRAFT_KEYS.request, 2000), null);
});

test("expired or corrupt drafts are removed", () => {
  const expired = memoryStorage();
  saveFormDraft(expired, DRAFT_KEYS.request, { name: "old" }, 1000);
  assert.equal(
    loadFormDraft(expired, DRAFT_KEYS.request, 1000 + DRAFT_TTL_MS + 1),
    null,
  );
  assert.equal(expired.getItem(DRAFT_KEYS.request), null);

  const corrupt = memoryStorage();
  corrupt.setItem(DRAFT_KEYS.donor, "{bad json");
  assert.equal(loadFormDraft(corrupt, DRAFT_KEYS.donor, 1000), null);
  assert.equal(corrupt.getItem(DRAFT_KEYS.donor), null);

  const wrongVersion = memoryStorage();
  wrongVersion.setItem(
    DRAFT_KEYS.donor,
    JSON.stringify({ version: 2, savedAt: 1000, data: {} }),
  );
  assert.equal(loadFormDraft(wrongVersion, DRAFT_KEYS.donor, 2000), null);
});

test("draft field picking keeps only known safe fields", () => {
  const cleaned = pickDraftFields<Record<string, unknown>>(
    {
      name: "Sita",
      phone: "9812345678",
      website: "spam",
      notes: "x".repeat(600),
      unitsNeeded: 3,
      junk: "drop me",
      publicListed: true,
      nested: { bad: true },
    },
    [
      "name",
      "phone",
      "unitsNeeded",
      "notes",
      "publicListed",
    ],
  );
  assert.deepEqual(cleaned, {
    name: "Sita",
    phone: "9812345678",
    unitsNeeded: 3,
    notes: "x".repeat(500),
    publicListed: true,
  });
  assert.equal("website" in cleaned, false);
  assert.deepEqual(pickDraftFields("not an object", ["name"]), {});
});

test("request and donor forms wire drafts, discard, retry and clearing", async () => {
  const request = await read("src/components/RequestForm.tsx");
  for (const pattern of [
    /DRAFT_KEYS\.request/,
    /loadFormDraft/,
    /saveFormDraft/,
    /clearFormDraft/,
    /t\.common\.draftRestored/,
    /t\.common\.draftDiscard/,
    /t\.common\.tryAgain/,
    /retryAfterSeconds/,
    /const \{ website: _website, \.\.\.safe \} = form;/,
  ]) {
    assert.match(request, pattern);
  }

  const donor = await read("src/components/DonorForm.tsx");
  for (const pattern of [
    /DRAFT_KEYS\.donor/,
    /loadFormDraft/,
    /saveFormDraft/,
    /clearFormDraft/,
    /t\.common\.draftRestored/,
    /t\.common\.draftDiscard/,
    /t\.common\.tryAgain/,
    /retryAfterSeconds/,
  ]) {
    assert.match(donor, pattern);
  }
  assert.doesNotMatch(
    donor,
    /saveFormDraft\([^)]*\{[^}]*\b(otpCode|otpSent|verifiedPhone|channelVerify)\b/s,
    "donor draft must not save OTP or verification fields",
  );
});

test("draft and retry text exists in English and Nepali", async () => {
  for (const locale of ["en", "ne"]) {
    const source = await read(`src/shared/i18n/locales/${locale}.ts`);
    for (const key of [
      "draftRestored:",
      "draftSaved:",
      "draftDiscard:",
      "tryAgain:",
      "errRateLimit:",
    ]) {
      assert.ok(source.includes(key), `${locale} is missing ${key}`);
    }
  }
});
