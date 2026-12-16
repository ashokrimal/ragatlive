import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("the donor form hides email verification when email is off", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/DonorForm.tsx"),
    "utf8",
  );
  assert.match(source, /emailDelivery !== "off" && \(/);
  assert.match(source, /t\.donorForm\.emailUnavailableNote/);
  assert.doesNotMatch(source, /emailOffNote/);
});

test("donor email notes do not talk about deployment or providers", async () => {
  for (const locale of ["en", "ne"]) {
    const source = await readFile(
      path.join(process.cwd(), `src/shared/i18n/locales/${locale}.ts`),
      "utf8",
    );
    assert.ok(!/emailOffNote/.test(source), `${locale} still has emailOffNote`);
    const start = source.indexOf("emailUnavailableNote:");
    const end = source.indexOf("verifyPhoneOptional:", start);
    const block = source.slice(start, end);
    assert.ok(start > 0 && end > start, `${locale} email notes missing`);
    assert.doesNotMatch(block, /deployment|Resend|डिप्लोयमेन्ट/i);
  }
});
