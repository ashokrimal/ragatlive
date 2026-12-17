import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { localeSources } from "../src/shared/i18n";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the post-request action uses one English label everywhere", () => {
  const en = localeSources.en;
  const labels = [
    en.nav?.needBlood,
    en.home?.ctaNeedBlood,
    en.home?.heroCaptionCta,
    en.home?.ctaBandPrimary,
    en.board?.postRequest,
    en.board?.postARequest,
  ];
  for (const label of labels) {
    assert.equal(label, "Post a blood request");
  }
});

test("the post-request action uses one Nepali label everywhere", () => {
  const ne = localeSources.ne;
  const labels = [
    ne.nav?.needBlood,
    ne.home?.ctaNeedBlood,
    ne.home?.heroCaptionCta,
    ne.home?.ctaBandPrimary,
    ne.board?.postRequest,
    ne.board?.postARequest,
  ];
  for (const label of labels) {
    assert.equal(label, "रगत अनुरोध राख्नुहोस्");
  }
});

test("the home hero has one tagline and no Nepali subtitle tagline", async () => {
  const sections = await read("src/components/HomeSections.tsx");
  assert.match(sections, /t\.home\.heroTitle/);
  assert.doesNotMatch(sections, /t\.home\.heroNepali/);
});

test("the extra tagline lines are removed from the footer and preloader", async () => {
  const footer = await read("src/components/SiteFooter.tsx");
  assert.match(footer, /t\.home\.footerTagline/);
  assert.doesNotMatch(footer, /t\.home\.footerNepali/);
  assert.doesNotMatch(footer, /Donate • Request • Save Lives/);

  const preloader = await read("src/components/Preloader.tsx");
  assert.doesNotMatch(preloader, /Donate • Request • Save Lives/);
});

test("Nepali taglines use natural words, not स्टाटस or लाइभ", () => {
  const ne = localeSources.ne;
  const text = [
    ne.home?.heroNepali,
    ne.home?.footerNepali,
    ne.home?.heroBody,
    ne.home?.heroCaption,
    ne.home?.mechanismLead,
    ne.home?.step2Body,
    ne.board?.liveAcrossNepal,
    ne.time?.checkedLive,
  ].join("\n");
  assert.doesNotMatch(text, /स्टाटस/);
  assert.doesNotMatch(text, /लाइभ/);
  assert.match(String(ne.home?.heroNepali), /प्रत्यक्ष/);
  assert.match(String(ne.home?.footerNepali), /अवस्था/);
  assert.match(String(ne.board?.liveAcrossNepal), /प्रत्यक्ष/);
});
