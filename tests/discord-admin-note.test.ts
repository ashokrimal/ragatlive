import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

async function read(file: string): Promise<string> {
  return readFile(path.join(process.cwd(), file), "utf8");
}

test("the Discord card notes that a server admin is needed", async () => {
  const source = await read("src/components/BotsPageClient.tsx");
  assert.match(source, /note=\{b\.discord\.note\}/);
  assert.match(source, /\{note &&/);
  assert.doesNotMatch(source, /Add to your server/);

  const enDiscord = en.bots!.discord!;
  const neDiscord = ne.bots!.discord!;
  assert.match(String(enDiscord.note), /server admin/i);
  assert.match(String(enDiscord.note), /regular donor/i);
  assert.match(String(neDiscord.note), /प्रशासक/);
  assert.match(String(neDiscord.note), /रक्तदाता/);
  assert.match(String(enDiscord.action), /server admin/i);
  assert.match(String(neDiscord.action), /प्रशासक/);
  assert.doesNotMatch(String(enDiscord.action), /^Add to your server$/i);
  assert.match(String(enDiscord.tagline), /server admin/i);
  assert.match(String(neDiscord.tagline), /प्रशासक/);
});

test("the Discord guide tells non-admins what to do and keeps the action label", async () => {
  const page = await read("src/app/discord/page.tsx");
  assert.match(page, /Discord needs a server admin today/);
  assert.match(page, /ask a server admin/i);
  assert.match(page, /Invite bot \(server admin\)/);
  assert.match(page, /label: "Invite bot \(server admin\)"/);
  assert.match(page, /A regular donor can use the bot only after an admin adds it/);
  assert.doesNotMatch(page, /label: "Invite the bot"/);
});

test("the WhatsApp page Discord card uses the admin label and note", () => {
  const enPage = en.whatsappPage!;
  const nePage = ne.whatsappPage!;
  assert.match(String(enPage.discordBody), /server admin/i);
  assert.match(String(enPage.discordAction), /server admin/i);
  assert.match(String(nePage.discordBody), /प्रशासक/);
  assert.match(String(nePage.discordAction), /प्रशासक/);
  assert.equal(enPage.discordAction, en.bots!.discord!.action);
  assert.equal(nePage.discordAction, ne.bots!.discord!.action);
});
