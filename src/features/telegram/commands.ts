/**
 * The Telegram command menu, sent to Telegram by
 * `scripts/set-telegram-webhook.mjs` and read by the tests.
 *
 * Keep this list in step with the words the shared bot brain understands (see
 * `src/features/whatsapp/handlers.ts` and `src/features/site-commands.ts`) and
 * with the Discord slash commands in `src/features/discord/interactions.ts`.
 * Telegram command names allow only lowercase letters, digits and underscores.
 */

export interface TelegramCommand {
  command: string;
  description: string;
}

export const TELEGRAM_COMMANDS: TelegramCommand[] = [
  { command: "start", description: "Start the bot and see what it can do" },
  { command: "help", description: "Show every command" },
  { command: "need", description: "Post a blood request" },
  { command: "status", description: "Check your live request" },
  { command: "done", description: "Close your active request" },
  { command: "donor", description: "Register as a blood donor" },
  { command: "id", description: "Show your Telegram ID" },
  { command: "link", description: "Link this chat to an existing donor account" },
  { command: "schedule", description: "Set your weekly availability hours" },
  { command: "pause", description: "Pause donor alerts" },
  { command: "stop", description: "Stop all donor alerts" },
  { command: "available", description: "Resume donor alerts" },
  { command: "donated", description: "Record a donation and start the 90-day gap" },
  { command: "public", description: "Show or hide your donor profile" },
  { command: "platform", description: "Choose the channel for donor alerts" },
  { command: "board", description: "See live blood requests" },
  { command: "support", description: "Sponsor RagatLive" },
  { command: "contributors", description: "See the people who built RagatLive" },
  { command: "contribute", description: "How to help without money" },
  { command: "site", description: "Website links" },
];

export const TELEGRAM_DESCRIPTION =
  "RagatLive coordinates emergency blood requests in Nepal. Post a request, register as a donor, see live requests, or find how to support and contribute.";

export const TELEGRAM_SHORT_DESCRIPTION =
  "Emergency blood coordination for Nepal.";
