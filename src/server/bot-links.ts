/**
 * Public entry links for the three bot channels. Only public values are used:
 * a WhatsApp number, a Telegram username and a Discord application id. No
 * secret leaves this module.
 */

export const DISCORD_PERMISSIONS = "2147568640";
const DISCORD_SCOPES = "bot%20applications.commands";

export interface BotEnv {
  WHATSAPP_BOT_NUMBER?: string;
  TELEGRAM_BOT_USERNAME?: string;
  NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?: string;
  DISCORD_APPLICATION_ID?: string;
}

function currentEnv(): BotEnv {
  return {
    WHATSAPP_BOT_NUMBER: process.env.WHATSAPP_BOT_NUMBER,
    TELEGRAM_BOT_USERNAME: process.env.TELEGRAM_BOT_USERNAME,
    NEXT_PUBLIC_TELEGRAM_BOT_USERNAME:
      process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME,
    DISCORD_APPLICATION_ID: process.env.DISCORD_APPLICATION_ID,
  };
}

export function whatsappBot(
  env: BotEnv = currentEnv(),
): { href: string; display: string } | null {
  const digits = (env.WHATSAPP_BOT_NUMBER ?? "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  // A number in the US 555 range is a test number (Meta's test number is
  // +1 555 141 8907). Never show it as a live contact.
  if (digits.startsWith("1555")) return null;
  const template = "Blood group: \nHospital: \nContact: ";
  return {
    href: `https://wa.me/${digits}?text=${encodeURIComponent(template)}`,
    display:
      digits.length === 13
        ? `+${digits.slice(0, 3)} ${digits.slice(3, 5)}-${digits.slice(5, 9)}-${digits.slice(9)}`
        : `+${digits}`,
  };
}

export function telegramBot(
  env: BotEnv = currentEnv(),
): { href: string; handle: string } | null {
  const raw = (
    env.TELEGRAM_BOT_USERNAME ??
    env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ??
    ""
  )
    .trim()
    .replace(/^@/, "");
  if (!/^[A-Za-z0-9_]{5,32}$/.test(raw)) return null;
  return { href: `https://t.me/${raw}`, handle: `@${raw}` };
}

export function discordBotInvite(env: BotEnv = currentEnv()): string | null {
  const appId = (env.DISCORD_APPLICATION_ID ?? "").trim();
  if (!/^\d{15,25}$/.test(appId)) return null;
  return `https://discord.com/oauth2/authorize?client_id=${appId}&scope=${DISCORD_SCOPES}&permissions=${DISCORD_PERMISSIONS}`;
}
