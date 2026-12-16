import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { limitationsEn } from "../src/shared/i18n/locales/limitations-en";
import { localeSources } from "../src/shared/i18n";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the Bots page and Limitations page call the bot channels beta", async () => {
  const bots = await read("src/components/BotsPageClient.tsx");
  assert.match(bots, /t\.bots\.beta/);
  assert.match(bots, /b\.betaNote/);
  assert.doesNotMatch(bots, /t\.bots\.live\b/);

  assert.equal(localeSources.en.bots?.beta, "Beta");
  assert.match(localeSources.en.bots?.betaNote ?? "", /beta/i);
  assert.match(localeSources.en.whatsappPage?.liveBadge ?? "", /Beta/);

  const botItem = limitationsEn.limited.find((item) =>
    /bot/i.test(item.title),
  );
  assert.ok(botItem, "Limitations page has no bot entry");
  assert.match(botItem.title, /\bbeta\b/i);
  assert.match(botItem.body, /\bbeta\b/i);
});

test("a test WhatsApp number is never shown as a live contact", async () => {
  const source = await read("src/server/bot-links.ts");
  assert.match(source, /digits\.startsWith\("1555"\)/);
});
