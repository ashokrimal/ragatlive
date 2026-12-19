import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { limitationsEn } from "../src/shared/i18n/locales/limitations-en";
import { limitationsNe } from "../src/shared/i18n/locales/limitations-ne";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

async function readClient(): Promise<string> {
  return read("src/components/LimitationsPageClient.tsx");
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
    assert.ok(dict.works.length >= 4, "family works list should be present");
    assert.doesNotMatch(dict.works.join(" "), /Report abuse\./);
  }
});

test("the public page keeps only the family section, with no developer list or issue links", async () => {
  const source = await readClient();

  assert.ok(source.indexOf('id="know"') > 0, "family section should have an id");
  assert.doesNotMatch(source, /id="developer"/);
  assert.doesNotMatch(source, /IssueLink|issueUrl|issueLink/);
  assert.doesNotMatch(source, /l\.limited|l\.notReady|l\.checklist|l\.devTitle/);
  assert.match(source, /l\.works/);
  assert.match(source, /l\.know/);
  assert.match(source, /\{l\.summary\}/);
  assert.match(source, /scroll-mt-24/);
});

test("the developer readiness list lives in the repo", async () => {
  const doc = await read("docs/limitations.md");
  assert.match(doc, /Technical readiness/i);
  assert.match(doc, /Checklist before presenting a deployment as production/);
  assert.match(doc, /Backup and restore/i);
  assert.match(doc, /Monitoring and alerting/i);
  assert.match(doc, /Admin sign-in/);
  assert.doesNotMatch(doc, /Admin access is a shared URL token/);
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

test("the family labels exist in English and Nepali", () => {
  for (const [lang, dict] of [
    ["en", limitationsEn],
    ["ne", limitationsNe],
  ] as const) {
    for (const value of [
      dict.summary,
      dict.knowTitle,
      dict.knowIntro,
      dict.knowListTitle,
      dict.worksTitle,
    ]) {
      assert.ok(value.trim().length > 0, `${lang} limitations label is empty`);
    }
    assert.doesNotMatch(dict.summary, /Developer readiness/);
  }
});
