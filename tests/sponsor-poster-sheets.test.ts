import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  resolveSponsorPosterLang,
  resolveSponsorPosterSize,
  sponsorPosterPageRule,
  SPONSOR_POSTER_LANGS,
  SPONSOR_POSTER_SIZES,
} from "../src/shared/sponsor-poster";
import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

async function read(relativePath: string) {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the sponsor poster accepts A4 or A5 and both, English or Nepali", () => {
  assert.deepEqual([...SPONSOR_POSTER_SIZES], ["A4", "A5"]);
  assert.deepEqual([...SPONSOR_POSTER_LANGS], ["both", "en", "ne"]);
  assert.equal(resolveSponsorPosterSize("A4"), "A4");
  assert.equal(resolveSponsorPosterSize("A5"), "A5");
  assert.equal(resolveSponsorPosterSize("A3"), "A4");
  assert.equal(resolveSponsorPosterSize(undefined), "A4");
  assert.equal(resolveSponsorPosterLang("both"), "both");
  assert.equal(resolveSponsorPosterLang("en"), "en");
  assert.equal(resolveSponsorPosterLang("ne"), "ne");
  assert.equal(resolveSponsorPosterLang("fr"), "both");
  assert.equal(resolveSponsorPosterLang(undefined), "both");
});

test("the print rule sets the chosen paper size and margin", () => {
  assert.equal(
    sponsorPosterPageRule("A4"),
    "@page { size: A4 portrait; margin: 10mm; }",
  );
  assert.equal(
    sponsorPosterPageRule("A5"),
    "@page { size: A5 portrait; margin: 5mm; }",
  );
});

test("the choices are in English and Nepali dictionaries", () => {
  for (const dict of [en.sponsorPoster, ne.sponsorPoster]) {
    const d = dict as Record<string, string>;
    for (const key of [
      "sizeLabel",
      "sizeA4",
      "sizeA5",
      "langLabel",
      "langBoth",
      "langEnglish",
      "langNepali",
      "update",
      "printHint",
    ] as const) {
      assert.ok(d[key].trim().length > 0, `${key} is empty`);
    }
  }
  assert.match(en.sponsorPoster.sizeA4, /A4/);
  assert.match(en.sponsorPoster.sizeA5, /A5/);
  assert.match((ne.sponsorPoster as Record<string, string>).langNepali, /नेपाली/);
});

test("the poster page renders both size and language choices from the URL", async () => {
  const source = await read("src/app/sponsor-poster/page.tsx");

  assert.match(source, /searchParams: Promise<\{ size\?: string; lang\?: string \}>/);
  assert.match(source, /resolveSponsorPosterSize\(params\.size\)/);
  assert.match(source, /resolveSponsorPosterLang\(params\.lang\)/);
  assert.match(source, /sponsorPosterPageRule\(size\)/);
  assert.match(source, /data-size=\{size\.toLowerCase\(\)\}/);
  assert.match(source, /data-lang=\{lang\}/);
  assert.match(source, /name="size"/);
  assert.match(source, /name="lang"/);
  assert.match(source, /SPONSOR_POSTER_SIZES\.map/);
  assert.match(source, /SPONSOR_POSTER_LANGS\.map/);
  assert.match(source, /DIRECT_SPONSORS\.filter\(\(item\) => !item\.hidden\)/);
  assert.match(source, /showEn/);
  assert.match(source, /showNe/);
  assert.match(source, /en\.accountCheck\.replace\("\{name\}", item\.holder\)/);
  assert.match(source, /ne\.accountCheck\.replace\("\{name\}", item\.holder\)/);
  assert.match(source, /en\.note/);
  assert.match(source, /ne\.note/);
  assert.doesNotMatch(source, /Ashok Rimal/);
});

test("the poster print CSS gives A5 and Nepali-only sheets their own sizes", async () => {
  const source = await read("src/app/sponsor-poster/page.tsx");
  const pageCss = source.slice(source.indexOf("const POSTER_CSS"), source.indexOf("export default async function"));

  assert.match(pageCss, /\.sponsor-poster\[data-size="a5"\] \.poster-sheet \{ padding: 4mm; \}/);
  assert.match(pageCss, /@media print \{[\s\S]*data-size="a4"[\s\S]*border-width: 3mm;/);
  assert.match(pageCss, /@media print \{[\s\S]*data-size="a5"[\s\S]*border-width: 2mm;/);

  const baseTitle = pageCss.match(/\.sponsor-poster \.poster-title \{ font-size: ([0-9.]+)mm;/);
  const nepaliTitle = pageCss.match(/\.sponsor-poster\[data-lang="ne"\] \.poster-title \{ font-size: ([0-9.]+)mm;/);
  const a5Title = pageCss.match(/\.sponsor-poster\[data-size="a5"\] \.poster-title \{ font-size: ([0-9.]+)mm;/);
  const a5NepaliTitle = pageCss.match(/\.sponsor-poster\[data-size="a5"\]\[data-lang="ne"\] \.poster-title \{ font-size: ([0-9.]+)mm;/);
  assert.ok(baseTitle && nepaliTitle && a5Title && a5NepaliTitle);
  assert.ok(Number(nepaliTitle[1]) > Number(baseTitle[1]));
  assert.ok(Number(a5NepaliTitle[1]) > Number(a5Title[1]));
  assert.ok(Number(a5Title[1]) < Number(baseTitle[1]));
});

test("the team guide records the poster sizes and language choices", async () => {
  const team = await read("docs/team.md");
  const start = team.indexOf("A print-ready poster lives at `/sponsor-poster`");
  assert.ok(start >= 0, "poster paragraph is missing");
  const paragraph = team.slice(start, start + 800);
  assert.match(paragraph, /A4 or A5/);
  assert.match(paragraph, /English only or Nepali only/);
  assert.match(paragraph, /DIRECT_SPONSORS/);
  assert.match(paragraph, /safety line/);
  assert.match(paragraph, /@page/);
});
