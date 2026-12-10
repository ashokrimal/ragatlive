#!/usr/bin/env node
/**
 * Point @RagatLiveBot at this deployment.
 *
 * Usage:
 *   TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... NEXT_PUBLIC_SITE_URL=https://example.com \
 *     npm run telegram:webhook
 *
 * The secret is registered with Telegram and echoed back on every delivery;
 * the webhook route rejects anything without it.
 */

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
const origin = (process.argv[2] ?? process.env.NEXT_PUBLIC_SITE_URL ?? "")
  .trim()
  .replace(/\/$/, "");

if (!token || !secret || !origin) {
  console.error(
    "Set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET, and pass the site origin as an argument or in NEXT_PUBLIC_SITE_URL.",
  );
  process.exit(1);
}
if (secret.length < 16) {
  console.error("TELEGRAM_WEBHOOK_SECRET must be at least 16 characters (use: openssl rand -hex 32).");
  process.exit(1);
}

async function call(method, body) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || !json.ok) {
    console.error(`${method} failed:`, response.status, json.description ?? "");
    process.exit(1);
  }
  return json.result;
}

const me = await call("getMe");
console.log(`Bot: @${me.username} (${me.first_name})`);

await call("setMyCommands", {
  commands: [
    { command: "start", description: "Welcome and command list" },
    { command: "help", description: "Show what the bot can do" },
    { command: "status", description: "Check your live request" },
    { command: "done", description: "Close your active request" },
    { command: "pause", description: "Pause donor matching" },
    { command: "available", description: "Resume donor matching" },
    { command: "donated", description: "Record a donation" },
    { command: "public", description: "Show or hide your donor profile" },
    { command: "platform", description: "Set your alert platform" },
  ],
});

await call("setMyDescription", {
  description:
    "RagatLive coordinates emergency blood requests in Nepal. Post a request, register as a donor, or reply to alerts.",
});

await call("setMyShortDescription", {
  short_description: "Emergency blood coordination for Nepal.",
});

const url = `${origin}/api/webhooks/telegram`;
await call("setWebhook", {
  url,
  secret_token: secret,
  allowed_updates: ["message", "edited_message", "callback_query"],
  drop_pending_updates: true,
});

const info = await call("getWebhookInfo");
console.log(`Webhook set: ${info.url}`);
console.log(`Pending updates: ${info.pending_update_count ?? 0}`);
if (info.last_error_message) {
  console.warn(`Telegram reports: ${info.last_error_message}`);
}
