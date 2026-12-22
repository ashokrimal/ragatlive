import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";
import { formatExpiryTime } from "../src/shared/utils";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("active cards show time since posting and time left", async () => {
  const card = await read("src/components/RequestCard.tsx");
  assert.match(card, /relativeTime\(lang, request\.createdAt, now, t\)/);
  assert.match(card, /request\.expiresAt/);
  assert.match(card, /hoursLeft\(request\.expiresAt, now\)/);
  assert.match(card, /formatExpiryTime\(request\.expiresAt, lang, now\)/);
  assert.match(card, /isActive &&/);
});

test("the status page uses the same expiry helper", async () => {
  const view = await read("src/components/RequestStatusView.tsx");
  assert.match(view, /request\.expiresAt/);
  assert.match(view, /hoursLeft\(request\.expiresAt, now\)/);
  assert.match(view, /formatExpiryTime\(request\.expiresAt, lang, now\)/);
  assert.match(view, /relativeTime\(lang, request\.createdAt, now, t\)/);
});

test("expiry time uses the active country timezone and the passed now", () => {
  const now = Date.parse("2026-12-22T12:00:00.000Z");
  assert.equal(
    formatExpiryTime("2026-12-22T16:00:00.000Z", "en", now),
    "today 21:45",
  );
  assert.equal(
    formatExpiryTime("2026-12-22T18:30:00.000Z", "en", now),
    "23 Dec, 00:15",
  );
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
