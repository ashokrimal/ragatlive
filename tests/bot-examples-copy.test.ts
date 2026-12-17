import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { formatPhoneDisplay, plainExampleText } from "../src/shared/bot-text";
import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

test("phone numbers show in a readable grouped form", () => {
  assert.equal(formatPhoneDisplay("+9779812345678"), "+977 98-1234-5678");
  assert.equal(formatPhoneDisplay("+14155550123"), "+1 415 555 0123");
  assert.equal(formatPhoneDisplay("+15551418907"), "+1 555 141 8907");
  assert.equal(formatPhoneDisplay("+9779812345678").includes("+9779812345678"), false);
  assert.equal(formatPhoneDisplay("+14155550123").includes("+14155550123"), false);
});

test("example text keeps its words and copies a phone as plain digits", () => {
  assert.equal(
    plainExampleText("O+ 2 units Bir Hospital 98XXXXXXXX"),
    "O+ 2 units Bir Hospital 98XXXXXXXX",
  );
  assert.equal(
    plainExampleText("Call +1 555 141 8907 for O+ 2 units"),
    "Call +15551418907 for O+ 2 units",
  );
});

test("each example is a button that copies text and shows Copied", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/BotsPageClient.tsx"),
    "utf8",
  );
  assert.match(source, /<button[\s\S]*?onClick=\{\(\) => void copyExample\(example\)\}/);
  assert.match(source, /navigator\.clipboard\.writeText\(plainExampleText\(example\)\)/);
  assert.match(source, /setCopiedExample\(example\)/);
  assert.match(source, /\{copied \? t\.bots\.copied : null\}/);
  assert.match(source, /aria-label=\{`\$\{example\}. \$\{t\.bots\.copyExampleAria\}`\}/);
  assert.match(source, /min-h-11 w-full/);
  // The example messages stay unchanged.
  assert.match(source, /"O\+ 2 units Lumbini Hospital Butwal urgent 98XXXXXXXX"/);
  assert.match(source, /"O\+ ragat chahiyo Bir Hospital Kathmandu 98XXXXXXXX"/);
});

test("copy text exists in English and Nepali", () => {
  for (const [lang, dict] of [
    ["en", en.bots!],
    ["ne", ne.bots!],
  ] as const) {
    assert.ok(String(dict.copied ?? "").trim().length > 0, `${lang} copied is empty`);
    assert.ok(
      String(dict.copyExampleAria ?? "").trim().length > 0,
      `${lang} copyExampleAria is empty`,
    );
  }
});
