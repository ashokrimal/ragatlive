import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

async function readSupport(): Promise<string> {
  return readFile(
    path.join(process.cwd(), "src/components/SupportPageClient.tsx"),
    "utf8",
  );
}

test("the same-phone box uses dictionary text in English and Nepali", async () => {
  const source = await readSupport();
  assert.match(source, /s\.samePhoneTitle/);
  assert.match(source, /s\.samePhoneBody/);
  assert.match(source, /s\.samePhoneTitle/);
  assert.match(source, /s\.copyNumber/);
  assert.match(source, /s\.saveQr/);
  assert.match(source, /s\.saveQrAria/);
  assert.match(source, /download=\{`ragatlive-\$\{item\.id\}-qr\.webp`\}/);

  for (const key of [
    "samePhoneTitle",
    "samePhoneBody",
    "saveQr",
    "saveQrAria",
  ] as const) {
    assert.ok(String(en.support?.[key] ?? "").trim().length > 0, `en.${key}`);
    assert.ok(String(ne.support?.[key] ?? "").trim().length > 0, `ne.${key}`);
  }
  assert.match(String(en.support?.samePhoneBody), /\{method\}/);
  assert.match(String(ne.support?.samePhoneBody), /\{method\}/);
  assert.match(String(en.support?.saveQrAria), /\{method\}/);
  assert.match(String(ne.support?.saveQrAria), /\{method\}/);
});

test("the same-phone path has a visible primary copy button and save link", async () => {
  const source = await readSupport();
  const boxStart = source.indexOf("s.samePhoneTitle");
  const boxEnd = source.indexOf("s.scanQr", boxStart);
  const box = source.slice(boxStart, boxEnd);
  assert.match(box, /onClick=\{\(\)\s*=>\s*copyNumber\(item\.id, item\.payTo!\)\s*\}/);
  assert.match(box, /className="btn btn-blood min-h-11 px-3 text-\[13px\]"/);
  assert.match(box, /<a[\s\S]*?href=\{item\.qrSrc\}[\s\S]*?download=/);
  assert.match(box, /<Download/);
  assert.doesNotMatch(box, />\s*\{item\.payTo\}\s*</);
});

test("the QR scan path is kept for a second phone or a printout", () => {
  const enScan = String(en.support?.scanQr ?? "");
  const neScan = String(ne.support?.scanQr ?? "");
  assert.match(enScan, /second phone|printout/i);
  assert.match(neScan, /अर्को फोन|प्रिन्ट/);
  assert.match(String(en.support?.directSponsorBody ?? ""), /On this phone/i);
  assert.match(String(ne.support?.directSponsorBody ?? ""), /यही फोनमा/);
});
