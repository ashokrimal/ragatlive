/**
 * Public entry links for the three bot channels. Only public values are used:
 * a WhatsApp number, a Telegram username and a Discord application id. No
 * secret leaves this module.
 */

export const DISCORD_PERMISSIONS = "2147568640";
const DISCORD_SCOPES = "bot%20applications.commands";

export function whatsappBot(
  env: NodeJS.ProcessEnv = process.env,
): { href: string; display: string } | null {
  const digits = (env.WHATSAPP_BOT_NUMBER ?? "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  return {
    href: `https://wa.me/${digits}`,
    display:
      digits.length === 13
        ? `+${digits.slice(0, 3)} ${digits.slice(3, 5)}-${digits.slice(5, 9)}-${digits.slice(9)}`
        : `+${digits}`,
  };
}

export function telegramBot(
  env: NodeJS.ProcessEnv = process.env,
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

export function discordBotInvite(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const appId = (env.DISCORD_APPLICATION_ID ?? "").trim();
  if (!/^\d{15,25}$/.test(appId)) return null;
  return `https://discord.com/oauth2/authorize?client_id=${appId}&scope=${DISCORD_SCOPES}&permissions=${DISCORD_PERMISSIONS}`;
}
