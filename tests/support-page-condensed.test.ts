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

test("the support page has a short index with links to the main sections", async () => {
  const source = await readSupport();
  assert.match(source, /aria-label=\{s\.indexLabel\}/);
  for (const id of [
    "ways-to-give",
    "report-payment",
    "ledger",
    "supporters",
    "share",
  ]) {
    assert.ok(source.includes(`href="#${id}"`), `missing index link #${id}`);
    assert.ok(source.includes(`id="${id}"`), `missing section id ${id}`);
  }
  assert.match(source, /s\.indexWaysToGive/);
  assert.match(source, /s\.indexReport/);
  assert.match(source, /s\.indexLedger/);
  assert.match(source, /s\.indexSupporters/);
  assert.match(source, /s\.indexShare/);
});

test("the report form is behind a closed expandable section", async () => {
  const source = await readSupport();
  const detailsStart = source.indexOf('id="report-payment"');
  assert.ok(detailsStart > 0, "report-payment details not found");
  assert.ok(
    source.lastIndexOf("<details", detailsStart) > 0,
    "report-payment must be a details element",
  );
  const blockEnd = source.indexOf("</details>", detailsStart);
  const block = source.slice(detailsStart, blockEnd);
  assert.match(block, /<summary/);
  assert.match(block, /s\.thanksTitle/);
  assert.match(block, /<SponsorReportForm \/>/);
  assert.doesNotMatch(source, /<details[^>]*id="report-payment"[^>]*open/);
  assert.match(source, /details\.open = true/);
  assert.match(source, /openDetailsAndScroll\(event, "report-payment"\)/);
});

test("ledger rows are collapsed behind a details element", async () => {
  const source = await readSupport();
  const ledgerStart = source.indexOf('id="ledger"');
  const ledgerEnd = source.indexOf("id=\"ways-to-give\"", ledgerStart);
  const ledger = source.slice(ledgerStart, ledgerEnd);
  assert.match(ledger, /<details/);
  assert.match(ledger, /<summary/);
  assert.match(ledger, /s\.ledgerShowRows/);
  const detailsAt = ledger.indexOf("<details");
  const rowsAt = ledger.indexOf("ledger.incomeRows");
  assert.ok(detailsAt > 0 && rowsAt > detailsAt, "ledger rows must be inside details");
  assert.doesNotMatch(ledger, /<details[^>]*open/);
  assert.match(source, /openDetailsAndScroll\(event, `ledger-\$\{item\.kind\}`\)/);
});

test("full wallet and bank numbers are hidden, masked and copyable", async () => {
  const source = await readSupport();
  assert.match(source, /function maskNumber\(/);
  assert.match(source, /maskNumber\(item\.payTo\)/);
  assert.match(source, /s\.numberHidden/);
  assert.match(source, /s\.copyNumber/);
  assert.match(source, /copyNumber\(item\.id, item\.payTo!\)/);
  assert.doesNotMatch(source, />\s*\{item\.payTo\}\s*</);
  assert.match(source, /\{maskNumber\(item\.payTo\)\}/);
  assert.doesNotMatch(source, /replace\("\{number\}", item\.payTo\)/);
});

test("the new support text exists in English and Nepali", () => {
  const keys = [
    "indexLabel",
    "indexWaysToGive",
    "indexReport",
    "indexLedger",
    "indexSupporters",
    "indexShare",
    "copyNumber",
    "numberHidden",
    "ledgerShowRows",
    "tapQrToCopy",
    "copyQrAria",
  ] as const;
  const enSupport = en.support!;
  const neSupport = ne.support!;
  assert.ok(enSupport && neSupport, "support dictionaries should exist");
  for (const [lang, dict] of [
    ["en", enSupport],
    ["ne", neSupport],
  ] as const) {
    for (const key of keys) {
      assert.ok(
        String(dict[key] ?? "").trim().length > 0,
        `${lang} support.${key} is empty`,
      );
    }
  }
  assert.match(String(enSupport.ledgerShowRows), /\{n\}/);
  assert.match(String(neSupport.ledgerShowRows), /\{n\}/);
  assert.match(String(enSupport.copyQrAria), /\{method\}/);
  assert.match(String(neSupport.copyQrAria), /\{method\}/);
});
