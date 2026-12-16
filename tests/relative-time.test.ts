import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { dictionaries } from "../src/shared/i18n/locales";
import { relativeTime } from "../src/shared/i18n/ui";

const NOW = Date.parse("2026-12-16T12:00:00Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

test("English relative time uses singular and plural day, hour and minute words", () => {
  assert.equal(relativeTime("en", ago(30 * 1000), NOW), "just now");
  assert.equal(relativeTime("en", ago(MIN), NOW), "1 min ago");
  assert.equal(relativeTime("en", ago(5 * MIN), NOW), "5 min ago");
  assert.equal(relativeTime("en", ago(HOUR), NOW), "1 hr ago");
  assert.equal(relativeTime("en", ago(3 * HOUR), NOW), "3 hr ago");
  assert.equal(relativeTime("en", ago(DAY), NOW), "1 day ago");
  assert.equal(relativeTime("en", ago(2 * DAY), NOW), "2 days ago");
  assert.equal(relativeTime("en", ago(14 * DAY), NOW), "14 days ago");
});

test("Nepali relative time uses the day keys and they exist", () => {
  for (const key of ["minuteAgo", "minutesAgo", "hourAgo", "hoursAgo", "dayAgo", "daysAgo"] as const) {
    assert.ok(dictionaries.en.time[key], `en.time.${key} missing`);
    assert.ok(dictionaries.ne.time[key], `ne.time.${key} missing`);
  }
  assert.equal(relativeTime("ne", ago(DAY), NOW, dictionaries.ne), "1 दिन अघि");
  assert.equal(relativeTime("ne", ago(3 * DAY), NOW, dictionaries.ne), "3 दिन अघि");
  assert.doesNotMatch(dictionaries.en.time.daysAgo, /day ago$/);
});

test("no hard-coded relative time helper remains", async () => {
  const utils = await readFile(path.join(process.cwd(), "src/shared/utils.ts"), "utf8");
  assert.doesNotMatch(utils, /export function timeAgo/);
  const alerts = await readFile(path.join(process.cwd(), "src/components/WebAlerts.tsx"), "utf8");
  assert.doesNotMatch(alerts, /day ago|min ago|hr ago|just now/);
  const status = await readFile(path.join(process.cwd(), "src/components/RequestStatusView.tsx"), "utf8");
  assert.doesNotMatch(status, /timeAgo|\{isActive \? "Live" : "Closed"\} · checked/);
});
