import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the header has desktop and mobile entry points for accessibility settings", async () => {
  const header = await read("src/components/SiteHeader.tsx");
  const footer = await read("src/components/SiteFooter.tsx");

  assert.match(header, /import \{ AccessibilitySettings \}/);
  assert.match(header, /<div className="hidden md:block">[\s\S]*?<AccessibilitySettings/);
  assert.match(header, /id="mobile-nav"[\s\S]*?<AccessibilitySettings/);
  assert.match(header, /labelClassName="hidden lg:inline"/);
  assert.match(header, /className="w-full justify-start"/);
  assert.doesNotMatch(footer, /AccessibilitySettings/);
});

test("the accessibility control has an accessible name and a 44px target", async () => {
  const settings = await read("src/components/AccessibilitySettings.tsx");
  assert.match(settings, /aria-label=\{a\.open\}/);
  assert.match(settings, /min-h-11 min-w-11/);
  assert.match(settings, /<Accessibility className="h-3\.5 w-3\.5 shrink-0" aria-hidden \/>/);
  assert.ok(String(en.accessibility?.open ?? "").trim().length > 0);
  assert.ok(String(ne.accessibility?.open ?? "").trim().length > 0);
});

test("the footer no longer duplicates the settings control", async () => {
  const footer = await read("src/components/SiteFooter.tsx");
  assert.match(footer, /LanguageToggle/);
  assert.doesNotMatch(footer, /AccessibilitySettings/);
  assert.doesNotMatch(footer, /t\.accessibility\.open/);
});
