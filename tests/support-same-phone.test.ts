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
  assert.doesNotMatch(String(en.support?.samePhoneBody), /\{method\}/);
  assert.doesNotMatch(String(ne.support?.samePhoneBody), /\{method\}/);
  assert.match(String(en.support?.saveQrAria), /\{method\}/);
  assert.match(String(ne.support?.saveQrAria), /\{method\}/);
});

test("the same-phone note is shown once before the sponsor list", async () => {
  const source = await readSupport();
  assert.equal(
    source.split("s.samePhoneTitle").length - 1,
    1,
    "same-phone title should appear once",
  );
  const note = source.indexOf("s.samePhoneTitle");
  const list = source.indexOf("DIRECT_SPONSORS.filter");
  assert.ok(note > 0 && list > note, "same-phone note should come before the list");
  const box = source.slice(note, list);
  assert.doesNotMatch(box, /copyNumber|item\.payTo|item\.qrSrc/);
});

test("each sponsor still has a copy button and a QR save link", async () => {
  const source = await readSupport();
  assert.match(source, /onClick=\{\s*\(\)\s*=>\s*item\.payTo && copyNumber\(item\.id, item\.payTo\)\s*\}/);
  assert.match(source, /copyNumber\(item\.id, item\.payTo!\)/);
  assert.match(source, /className="btn btn-blood min-h-11 px-3 text-\[13px\]"/);
  assert.match(source, /<a[\s\S]*?href=\{item\.qrSrc\}[\s\S]*?download=/);
  assert.match(source, /<Download/);
  assert.doesNotMatch(source, />\s*\{item\.payTo\}\s*</);
});

test("the QR scan path is kept for a second phone or a printout", () => {
  const enScan = String(en.support?.scanQr ?? "");
  const neScan = String(ne.support?.scanQr ?? "");
  assert.match(enScan, /second phone|printout/i);
  assert.match(neScan, /अर्को फोन|प्रिन्ट/);
  assert.match(String(en.support?.directSponsorBody ?? ""), /On this phone/i);
  assert.match(String(ne.support?.directSponsorBody ?? ""), /यही फोनमा/);
});
