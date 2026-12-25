import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { localeSources } from "../src/shared/i18n";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the home page keeps one primary post-request label", async () => {
  const en = localeSources.en;
  assert.equal(en.home?.ctaNeedBlood, "Post a blood request");
  assert.equal(en.nav?.needBlood, "Post request");
  assert.equal(en.home?.ctaBandPrimary, "Post a request");
  assert.equal(en.board?.postRequest, "Post request");
  assert.equal(en.board?.postARequest, "Post a request");
  const sections = await read("src/components/HomeSections.tsx");
  assert.doesNotMatch(sections, /t\.home\.heroCaptionCta/);
});

test("the post-request labels are short and natural in Nepali", () => {
  const ne = localeSources.ne;
  assert.equal(ne.home?.ctaNeedBlood, "रगत अनुरोध राख्नुहोस्");
  assert.equal(ne.nav?.needBlood, "अनुरोध राख्नुहोस्");
  assert.equal(ne.home?.ctaBandPrimary, "अनुरोध राख्नुहोस्");
  assert.equal(ne.board?.postRequest, "अनुरोध राख्नुहोस्");
  assert.equal(ne.board?.postARequest, "अनुरोध राख्नुहोस्");
});

test("home copy does not promise no verification next to the optional phone check", () => {
  const en = localeSources.en;
  const lead = String(en.home?.mechanismLead);
  assert.match(lead, /No passwords/);
  assert.doesNotMatch(lead, /verification/i);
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
