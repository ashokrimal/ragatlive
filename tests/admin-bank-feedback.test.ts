import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

async function read(...parts: string[]) {
  return readFile(path.join(process.cwd(), ...parts), "utf8");
}

test("admin bank fulfillment pages show an error when the record is rejected", async () => {
  const actions = await read("src/app/admin/operations/actions.ts");
  assert.match(actions, /redirect\("\/admin\/operations\?error=bank_fulfill"\)/);
  assert.match(actions, /let bankFailed = false/);
  assert.match(actions, /bankFailed = true/);

  const operations = await read("src/app/admin/operations/page.tsx");
  assert.match(operations, /error === "bank_fulfill"/);
  assert.match(operations, /role="alert"/);
  assert.match(operations, /t\.admin\.bloodBankFulfillFailed/);

  const bloodBanks = await read("src/app/admin/blood-banks/page.tsx");
  assert.match(bloodBanks, /redirect\("\/admin\/blood-banks\?error=bank_fulfill"\)/);
  assert.doesNotMatch(bloodBanks, /if \(!ok\) return;/);
  assert.match(bloodBanks, /error === "bank_fulfill"/);
  assert.match(bloodBanks, /role="alert"/);
  assert.match(bloodBanks, /t\.admin\.bloodBankFulfillFailed/);

  for (const locale of ["en", "ne"]) {
    const source = await read(`src/shared/i18n/locales/${locale}.ts`);
    assert.ok(
      source.includes("bloodBankFulfillFailed:"),
      `${locale} is missing bloodBankFulfillFailed`,
    );
  }
});
