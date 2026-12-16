import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("the footer has no static language list", async () => {
  const footer = await readFile(
    path.join(process.cwd(), "src/components/SiteFooter.tsx"),
    "utf8",
  );
  assert.doesNotMatch(footer, /LANGUAGES\.map/);
  assert.doesNotMatch(footer, /English · नेपाली/);
});

test("the home page has a single language control in the footer", async () => {
  const home = await readFile(
    path.join(process.cwd(), "src/components/HomeSections.tsx"),
    "utf8",
  );
  assert.doesNotMatch(home, /LanguageToggle/);

  const footer = await readFile(
    path.join(process.cwd(), "src/components/SiteFooter.tsx"),
    "utf8",
  );
  assert.match(footer, /LanguageToggle/);
});

test("the language label has no asterisk", async () => {
  for (const locale of ["en", "ne"]) {
    const source = await readFile(
      path.join(process.cwd(), `src/shared/i18n/locales/${locale}.ts`),
      "utf8",
    );
    const start = source.indexOf("languageLabel:");
    const end = source.indexOf(",", start);
    const value = source.slice(start, end);
    assert.doesNotMatch(value, /\*/);
  }
});