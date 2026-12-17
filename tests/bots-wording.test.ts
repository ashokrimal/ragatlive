import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { localeSources } from "../src/shared/i18n";

function botsText(locale: "en" | "ne"): string {
  const bots = localeSources[locale].bots;
  return [
    bots?.eyebrow,
    bots?.title,
    bots?.lead,
    bots?.betaNote,
    ...(bots?.works ?? []),
    bots?.phoneNote,
  ].join("\n");
}

test("the English bots block describes one bot on three channels, not three bots", () => {
  const bots = localeSources.en.bots;
  assert.match(String(bots?.eyebrow), /one bot, three channels/i);
  assert.match(String(bots?.lead), /^One bot works on WhatsApp, Telegram and Discord\./);
  assert.doesNotMatch(botsText("en"), /\b(?:three|all three) bots\b/i);
  assert.doesNotMatch(botsText("en"), /three bots/i);
});

test("the Nepali bots block describes one bot on three channels, not three bots", () => {
  const bots = localeSources.ne.bots;
  assert.match(String(bots?.eyebrow), /एउटै बोट, तीन च्यानल/);
  assert.match(String(bots?.lead), /^एउटै बोट/);
  assert.doesNotMatch(botsText("ne"), /तीनै बोट/);
  assert.doesNotMatch(botsText("ne"), /तीन बोट/);
});

test("the bots page shows the matching eyebrow and lead from the dictionary", async () => {
  const page = await readFile(
    path.join(process.cwd(), "src/components/BotsPageClient.tsx"),
    "utf8",
  );
  assert.match(page, /\{b\.eyebrow\}/);
  assert.match(page, /\{b\.lead\}/);
  assert.doesNotMatch(page, /All three bots|One bot, three channels|एउटै बोट|तीनै बोट/);
});

test("no bot guide page claims a different bot count", async () => {
  for (const file of [
    "src/app/telegram/page.tsx",
    "src/app/whatsapp/page.tsx",
    "src/app/discord/page.tsx",
    "src/components/BotGuidePage.tsx",
  ]) {
    const source = await readFile(path.join(process.cwd(), file), "utf8");
    assert.doesNotMatch(source, /\b(?:three|all three) bots\b/i, file);
    assert.doesNotMatch(source, /तीनै बोट/, file);
  }
});
