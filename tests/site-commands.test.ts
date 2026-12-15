import assert from "node:assert/strict";
import test from "node:test";

import { DISCORD_COMMANDS, handleDiscordInteraction } from "../src/features/discord/interactions";
import {
  answerSiteCommand,
  parseSiteCommand,
} from "../src/features/site-commands";
import { TELEGRAM_COMMANDS } from "../src/features/telegram/commands";
import { handleIncomingMessage } from "../src/features/whatsapp/handlers";
import { resetRateLimitClient } from "../src/server/rate-limit";

const ORIGIN = "https://ragatlive.test";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

test("site command words are recognised and a request is not one", () => {
  assert.deepEqual(parseSiteCommand("CONTRIBUTORS"), { kind: "contributors" });
  assert.deepEqual(parseSiteCommand("/support"), { kind: "support" });
  assert.deepEqual(parseSiteCommand("sponsor"), { kind: "support" });
  assert.deepEqual(parseSiteCommand("how to contribute"), { kind: "contribute" });
  assert.deepEqual(parseSiteCommand("site"), { kind: "site" });
  assert.deepEqual(parseSiteCommand("board"), { kind: "board", district: undefined });
  assert.deepEqual(parseSiteCommand("board Kathmandu"), {
    kind: "board",
    district: "kathmandu",
  });
  assert.equal(
    parseSiteCommand("O+ 2 units Bir Hospital Kathmandu urgent 9800000000"),
    null,
  );
  assert.equal(parseSiteCommand("register donor A+ Kathmandu"), null);
});

test("contributors, contribute and support replies carry the website links", async () => {
  const contributors = await answerSiteCommand("contributors", false, ORIGIN);
  assert.match(contributors?.[0] ?? "", /\/contributors/);
  assert.match(contributors?.[0] ?? "", /built RagatLive/);

  const contribute = await answerSiteCommand("contribute", false, ORIGIN);
  assert.match(contribute?.[0] ?? "", /\/contributors/);
  assert.match(contribute?.[0] ?? "", /good first issue/i);
  assert.match(contribute?.[0] ?? "", /github\.com\/ashokrimal\/ragatlive/);

  const support = await answerSiteCommand("support", false, ORIGIN);
  assert.match(support?.[0] ?? "", /\/support/);
  assert.match(support?.[0] ?? "", /eSewa/);
  assert.match(support?.[0] ?? "", /\/sponsor-poster/);

  const site = await answerSiteCommand("site", false, ORIGIN);
  assert.match(site?.[0] ?? "", /\/request/);
  assert.match(site?.[0] ?? "", /\/donors/);
  assert.match(site?.[0] ?? "", /\/blood-banks/);

  const nepali = await answerSiteCommand("support", true, ORIGIN);
  assert.match(nepali?.[0] ?? "", /सहयोग/);
  assert.match(nepali?.[0] ?? "", /\/support/);
});

test("board lists live requests and can filter by district", async () => {
  clearMemoryStore();
  const posted = await handleIncomingMessage(
    "+9779800000011",
    "O+ 2 units Bir Hospital Kathmandu urgent 9800000011",
    ORIGIN,
  );
  assert.match(posted.replies.join("\n"), /is live/);

  const reply = (await answerSiteCommand("board", false, ORIGIN))?.[0] ?? "";
  assert.match(reply, /O\+/);
  assert.match(reply, /Bir Hospital/);
  assert.match(reply, /\/r\/R[A-Z0-9]{8}/);

  const kathmandu = (await answerSiteCommand("board kathmandu", false, ORIGIN))?.[0] ?? "";
  assert.match(kathmandu, /Bir Hospital/);

  const kaski = (await answerSiteCommand("board Kaski", false, ORIGIN))?.[0] ?? "";
  assert.match(kaski, /No live requests/);

  const unknown = (await answerSiteCommand("board Atlantis", false, ORIGIN))?.[0] ?? "";
  assert.match(unknown, /No district named/);
});

test("every bot help lists the website commands", async () => {
  clearMemoryStore();
  const wa = await handleIncomingMessage("+9779800000022", "help", ORIGIN);
  assert.match(wa.replies[0], /BOARD/);
  assert.match(wa.replies[0], /SUPPORT/);
  assert.match(wa.replies[0], /CONTRIBUTORS/);
  assert.match(wa.replies[0], /CONTRIBUTE/);

  const ne = await handleIncomingMessage("+9779800000023", "help", ORIGIN, null, "WHATSAPP", "ne");
  assert.match(ne.replies[0], /BOARD/);
  assert.match(ne.replies[0], /SUPPORT/);

  const dc = await handleDiscordInteraction(
    {
      id: "help-website",
      type: 2,
      locale: "en-US",
      data: { name: "help" },
      user: { id: "discord-website-1" },
    },
    ORIGIN,
  );
  assert.match(dc, /\/board/);
  assert.match(dc, /\/support/);
  assert.match(dc, /\/contributors/);
  assert.match(dc, /\/platform/);
});

test("Telegram and Discord command lists stay valid and cover the website commands", () => {
  const telegram = new Set<string>();
  for (const command of TELEGRAM_COMMANDS) {
    assert.match(command.command, /^[a-z0-9_]{1,32}$/);
    assert.ok(
      command.description.length >= 1 && command.description.length <= 256,
      `${command.command}: description length`,
    );
    assert.equal(telegram.has(command.command), false, `${command.command}: duplicate`);
    telegram.add(command.command);
  }
  for (const name of ["board", "support", "contributors", "contribute", "site"]) {
    assert.ok(telegram.has(name), `Telegram is missing /${name}`);
  }

  const discord = new Set<string>();
  for (const command of DISCORD_COMMANDS) {
    assert.match(command.name, /^[a-z0-9_-]{1,32}$/);
    assert.ok(
      command.description.length >= 1 && command.description.length <= 100,
      `${command.name}: description length`,
    );
    assert.equal(discord.has(command.name), false, `${command.name}: duplicate`);
    discord.add(command.name);
  }
  for (const name of ["board", "support", "contributors", "contribute", "site"]) {
    assert.ok(discord.has(name), `Discord is missing /${name}`);
  }
});
