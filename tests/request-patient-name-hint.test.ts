import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the patient name field explains that it is public", async () => {
  const form = await read("src/components/RequestForm.tsx");
  assert.match(form, /t\.requestForm\.patientHint/);
  assert.ok((form.match(/t\.requestForm\.patientHint/g) ?? []).length >= 2);
});

test("the patient name hint exists in English and Nepali", () => {
  assert.equal(
    en.requestForm?.patientHint,
    "Shown on the public card only while the request is active.",
  );
  assert.ok(String(ne.requestForm?.patientHint ?? "").trim().length > 0);
});
