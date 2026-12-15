import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { normalizeCustomAmount } from "../src/shared/amounts";
import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

test("a typed amount copies as a plain number", () => {
  assert.equal(normalizeCustomAmount("750"), "750");
  assert.equal(normalizeCustomAmount("  1200  "), "1200");
  assert.equal(normalizeCustomAmount("1,500"), "1500");
  assert.equal(normalizeCustomAmount("Rs 2500"), "2500");
  assert.equal(normalizeCustomAmount("रु 300"), "300");
  assert.equal(normalizeCustomAmount("७५०"), "750");
  assert.equal(normalizeCustomAmount("0500"), "500");
});

test("an empty or non-numeric entry is rejected", () => {
  assert.equal(normalizeCustomAmount(""), null);
  assert.equal(normalizeCustomAmount("   "), null);
  assert.equal(normalizeCustomAmount("abc"), null);
  assert.equal(normalizeCustomAmount("12.5"), null);
  assert.equal(normalizeCustomAmount("-100"), null);
  assert.equal(normalizeCustomAmount("100 rupees"), null);
  assert.equal(normalizeCustomAmount("0"), null);
  assert.equal(normalizeCustomAmount("Rs"), null);
});

test("the Other chip text exists in English and Nepali", () => {
  for (const dict of [en.support, ne.support]) {
    const text = dict as Record<string, unknown>;
    for (const key of [
      "otherAmountChip",
      "otherAmountAria",
      "otherAmountLabel",
      "otherAmountPlaceholder",
      "otherAmountCopy",
      "amountInvalid",
    ]) {
      assert.equal(typeof text[key], "string", `missing ${key}`);
      assert.ok(String(text[key]).length > 0, `empty ${key}`);
    }
  }
});

test("the support page copies the typed amount only when it is valid", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/SupportPageClient.tsx"),
    "utf8",
  );
  assert.match(source, /s\.otherAmountChip/);
  assert.match(source, /normalizeCustomAmount\(otherAmount\)/);
  assert.match(source, /if \(!amount\) \{\s*setAmountStatus\(\{ amount: "", state: "invalid" \}\);\s*return;\s*\}/);
});
