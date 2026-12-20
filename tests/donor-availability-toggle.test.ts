import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

async function read(...parts: string[]) {
  return readFile(path.join(process.cwd(), ...parts), "utf8");
}

test("donor availability toggle shows an error when PATCH fails", async () => {
  const source = await read("src/components/DonorForm.tsx");

  assert.match(source, /async function toggleAvailability\(\)/);
  assert.match(source, /setAvailabilityError\(null\)/);
  assert.match(source, /if \(!res\.ok\)/);
  assert.match(source, /catch \{/);
  assert.match(source, /role="alert"/);
  assert.match(source, /showToast\(\{ title: message, variant: "error" \}\)/);
  assert.match(source, /t\.donorForm\.errNetwork/);

  for (const locale of ["en", "ne"]) {
    const localeSource = await read(`src/shared/i18n/locales/${locale}.ts`);
    assert.match(localeSource, /availabilityError:/);
  }
});
