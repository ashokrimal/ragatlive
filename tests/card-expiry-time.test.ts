import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("active cards show time since posting and time left", async () => {
  const card = await read("src/components/RequestCard.tsx");
  assert.match(card, /relativeTime\(lang, request\.createdAt, now, t\)/);
  assert.match(card, /request\.expiresAt/);
  assert.match(card, /hoursLeft\(request\.expiresAt, now\)/);
  assert.match(card, /formatExpiryTime\(request\.expiresAt, lang\)/);
  assert.match(card, /isActive &&/);
});

test("the status page uses the same expiry helper", async () => {
  const view = await read("src/components/RequestStatusView.tsx");
  assert.match(view, /request\.expiresAt/);
  assert.match(view, /hoursLeft\(request\.expiresAt, now\)/);
  assert.match(view, /formatExpiryTime\(request\.expiresAt, lang\)/);
  assert.match(view, /relativeTime\(lang, request\.createdAt, now, t\)/);
});

test("expiry text exists in English and Nepali", () => {
  for (const dict of [en, ne]) {
    const card = dict.card as Record<string, string>;
    for (const key of [
      "expiresIn",
      "expires",
      "timeLeft",
      "expiresAt",
      "expiryTime",
    ]) {
      assert.ok(String(card[key] ?? "").trim().length > 0, `card.${key} is empty`);
    }
  }
  assert.match(String(en.card?.expiresIn), /\{n\}/);
});
