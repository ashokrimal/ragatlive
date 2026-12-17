import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { limitationsEn } from "../src/shared/i18n/locales/limitations-en";
import { limitationsNe } from "../src/shared/i18n/locales/limitations-ne";

async function readClient(): Promise<string> {
  return readFile(
    path.join(process.cwd(), "src/components/LimitationsPageClient.tsx"),
    "utf8",
  );
}

test("the family section has plain warnings with no issue numbers or admin jargon", () => {
  for (const dict of [limitationsEn, limitationsNe]) {
    assert.ok(dict.know.length >= 3, "family warnings should be present");
    for (const item of dict.know) {
      const text = `${item.title} ${item.body}`;
      assert.doesNotMatch(text, /#\d+/, "no issue numbers in family text");
      assert.doesNotMatch(
        text,
        /\b(issue|admin|token|PostgreSQL|deployment|SMS provider)\b/i,
        "no admin jargon in family text",
      );
    }
  }
});

test("the page has jump links to the family and developer sections in order", async () => {
  const source = await readClient();
  const know = source.indexOf('id="know"');
  const developer = source.indexOf('id="developer"');
  assert.ok(know > 0, "family section should have an id");
  assert.ok(developer > 0, "developer section should have an id");
  assert.ok(know < developer, "family section should come before developer section");
  assert.match(source, /href="#know"/);
  assert.match(source, /href="#developer"/);
  assert.match(source, /\{l\.summary\}/);
  assert.match(source, /scroll-mt-24/);
});

test("issue links and technical lists stay out of the family section", async () => {
  const source = await readClient();
  const developer = source.indexOf('id="developer"');
  const family = source.slice(source.indexOf('id="know"'), developer);
  const rest = source.slice(developer);

  assert.doesNotMatch(family, /IssueLink|issueUrl|issueLink/);
  assert.doesNotMatch(family, /l\.limited|l\.notReady|l\.checklist/);
  assert.match(family, /l\.works/);
  assert.match(family, /l\.know/);

  assert.match(rest, /<IssueLink issue=\{item\.issue\} \/>/);
  assert.match(rest, /l\.limited/);
  assert.match(rest, /l\.notReady/);
  assert.match(rest, /l\.checklist/);
});

test("headings keep a valid order without skipped levels", async () => {
  const source = await readClient();
  const levels = [...source.matchAll(/<(h[1-4])\b/g)].map((match) =>
    Number(match[1][1]),
  );
  assert.ok(levels.length > 0);
  assert.equal(levels[0], 1);
  for (let i = 1; i < levels.length; i += 1) {
    assert.ok(
      levels[i] <= levels[i - 1] + 1,
      `heading order jumps from h${levels[i - 1]} to h${levels[i]}`,
    );
  }
});

test("the summary and jump labels exist in English and Nepali", () => {
  for (const [lang, dict] of [
    ["en", limitationsEn],
    ["ne", limitationsNe],
  ] as const) {
    for (const value of [
      dict.summary,
      dict.jumpLabel,
      dict.jumpKnow,
      dict.jumpDeveloper,
      dict.knowTitle,
      dict.knowIntro,
      dict.knowListTitle,
      dict.devTitle,
      dict.devIntro,
    ]) {
      assert.ok(value.trim().length > 0, `${lang} limitations label is empty`);
    }
  }
});
