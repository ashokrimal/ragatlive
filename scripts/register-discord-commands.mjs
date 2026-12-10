#!/usr/bin/env node
/**
 * Register the RagatLive slash commands with Discord.
 *
 * Run after deploying and setting the bot env vars:
 *   DISCORD_BOT_TOKEN=... DISCORD_APPLICATION_ID=... npm run discord:commands
 *
 * Set DISCORD_GUILD_ID to register in one server instantly while developing;
 * without it the commands are global and may take up to an hour to appear.
 *
 * Commands are upserted by name, one at a time. A bulk PUT would remove every
 * command not in the list, and Discord refuses that because the app's Entry
 * Point command (`launch`) must stay. This script never deletes anything.
 */
const token = process.env.DISCORD_BOT_TOKEN?.trim();
const applicationId = process.env.DISCORD_APPLICATION_ID?.trim();
const guildId = process.env.DISCORD_GUILD_ID?.trim();

if (!token || !applicationId) {
  console.error(
    "Set DISCORD_BOT_TOKEN and DISCORD_APPLICATION_ID before registering commands.",
  );
  process.exit(1);
}

const { DISCORD_COMMANDS } = await import("../src/features/discord/interactions.ts");

const base = `https://discord.com/api/v10/applications/${applicationId}`;
const url = guildId ? `${base}/guilds/${guildId}/commands` : `${base}/commands`;
const headers = {
  authorization: `Bot ${token}`,
  "content-type": "application/json",
};

const existingResponse = await fetch(url, { headers });
const existing = await existingResponse.json().catch(() => null);
if (!existingResponse.ok || !Array.isArray(existing)) {
  console.error("Could not read the current command list:", existing);
  process.exit(1);
}

const byName = new Map(existing.map((command) => [command.name, command]));
let created = 0;
let updated = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Command writes are rate limited per app; wait out a 429 and retry. */
async function write(requestUrl, method, command) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const response = await fetch(requestUrl, {
      method,
      headers,
      body: JSON.stringify(command),
    });
    const data = await response.json().catch(() => null);
    if (response.ok) return;
    if (response.status === 429 && attempt < 4) {
      const wait = Math.min(10_000, Math.ceil((data?.retry_after ?? 2) * 1000) + 250);
      console.warn(`Rate limited on /${command.name}; retrying in ${wait}ms`);
      await sleep(wait);
      continue;
    }
    console.error(`Discord rejected /${command.name}:`, data);
    process.exit(1);
  }
}

for (const command of DISCORD_COMMANDS) {
  const current = byName.get(command.name);
  await write(current ? `${url}/${current.id}` : url, current ? "PATCH" : "POST", command);
  if (current) updated += 1;
  else created += 1;
  // A short gap keeps a fresh app under Discord's command write limit.
  await sleep(300);
}

console.log(
  `Registered ${DISCORD_COMMANDS.length} slash commands (${created} new, ${updated} updated).`,
);

const kept = existing
  .filter((command) => !DISCORD_COMMANDS.some((c) => c.name === command.name))
  .map((command) => `/${command.name}`);
if (kept.length > 0) {
  console.log(`Kept existing commands not in this list: ${kept.join(", ")}`);
}
