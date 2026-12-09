#!/usr/bin/env node
/**
 * Register the RagatLive slash commands with Discord.
 *
 * Run after deploying and setting the bot env vars:
 *   DISCORD_BOT_TOKEN=... DISCORD_APPLICATION_ID=... npm run discord:commands
 *
 * Set DISCORD_GUILD_ID to register in one server instantly while developing;
 * without it the commands are global and may take up to an hour to appear.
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

const response = await fetch(url, {
  method: "PUT",
  headers: {
    authorization: `Bot ${token}`,
    "content-type": "application/json",
  },
  body: JSON.stringify(DISCORD_COMMANDS),
});

const data = await response.json().catch(() => null);
if (!response.ok) {
  console.error("Discord rejected the command list:", data);
  process.exit(1);
}

console.log(`Registered ${Array.isArray(data) ? data.length : 0} slash commands.`);
