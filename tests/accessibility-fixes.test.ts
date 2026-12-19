import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("support accessible names include the visible label text", () => {
  for (const dict of [en.support, ne.support]) {
    const text = dict as Record<string, string>;
    assert.ok(
      text.otherAmountAria.includes(text.otherAmountChip),
      "Other chip aria-label must include its visible text",
    );
    assert.ok(
      text.saveQrAria.includes(text.saveQr),
      "Save QR aria-label must include its visible text",
    );
  }
});

test("form errors and status changes use live regions", async () => {
  const requestForm = await read("src/components/RequestForm.tsx");
  const donorForm = await read("src/components/DonorForm.tsx");
  const statusView = await read("src/components/RequestStatusView.tsx");

  assert.match(requestForm, /formError && \(\s*<div role="alert"/);
  assert.match(donorForm, /formError && \(\s*<div role="alert"/);
  assert.match(
    statusView,
    /<p role="status" aria-live="polite" aria-atomic="true" className="sr-only">\s*\{banner\.title\}/,
  );
});

test("dialogs and the mobile menu use the shared focus trap", async () => {
  for (const file of [
    "src/components/AccessibilitySettings.tsx",
    "src/components/GlobalShortcuts.tsx",
    "src/components/SiteHeader.tsx",
  ]) {
    const source = await read(file);
    assert.match(source, /useDialogFocus</);
    assert.match(source, /tabIndex=\{-1\}/);
  }
  const hook = await read("src/components/useDialogFocus.ts");
  assert.match(hook, /openDialogs\.push\(container\)/);
  assert.match(hook, /trigger\.focus\(\)/);
});

test("every admin page has a unique title", async () => {
  const files = [
    "src/app/admin/alerts/page.tsx",
    "src/app/admin/analytics/page.tsx",
    "src/app/admin/deliveries/page.tsx",
    "src/app/admin/hospitals/page.tsx",
    "src/app/admin/moderation/page.tsx",
    "src/app/admin/ops/page.tsx",
    "src/app/admin/login/page.tsx",
  ];
  const titles: string[] = [];
  for (const file of files) {
    const source = await read(file);
    const block = source.match(/export async function generateMetadata\(\)[\s\S]*?\n\}/);
    assert.ok(block, `generateMetadata missing in ${file}`);
    const title = block[0].match(/title:\s*t\.([\w.]+)/)?.[1];
    assert.ok(title, `dictionary title missing in ${file}`);
    assert.doesNotMatch(block[0], /RagatLive/, `do not add the site name manually in ${file}`);
    titles.push(title);
  }
  assert.equal(new Set(titles).size, titles.length, "admin titles must be unique");
});
