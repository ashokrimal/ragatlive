import { isCountryCode } from "@/data/countries";

/**
 * Environment configuration, read once and validated up front.
 *
 * Nothing here throws on import: `assertEnv()` is called from
 * `src/instrumentation.ts` at server start, so a missing key fails the boot
 * with one readable message instead of the first WhatsApp message or cron run.
 */

export class EnvError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid environment:\n- ${problems.join("\n- ")}`);
    this.name = "EnvError";
  }
}

/** Trimmed value, or undefined when unset/blank. */
export function optionalEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/** Trimmed value; throws a named error when the key is missing. */
export function requiredEnv(name: string): string {
  const value = optionalEnv(name);
  if (!value) throw new EnvError([`${name} is required`]);
  return value;
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * The Postgres connection string, pooled first. The Prisma Postgres
 * integration on Vercel sets DATABASE_URL (direct TCP, only ~10 connections on
 * the free plan) and DATABASE_URL_POOLED; application traffic must use the
 * pooled endpoint. Returns "" when nothing usable is configured, which the
 * database client treats as "use the in-memory store".
 */
export function databaseUrl(): string {
  const candidates = [
    process.env.DATABASE_URL_POOLED,
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.PRISMA_DATABASE_URL,
  ];
  for (const candidate of candidates) {
    const url = candidate?.trim();
    if (!url) continue;
    if (url.startsWith("prisma+postgres://")) return "";
    if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
      return url;
    }
  }
  return "";
}

const TELEGRAM_KEYS = ["TELEGRAM_BOT_TOKEN", "TELEGRAM_WEBHOOK_SECRET"] as const;

const DISCORD_KEYS = [
  "DISCORD_BOT_TOKEN",
  "DISCORD_PUBLIC_KEY",
  "DISCORD_APPLICATION_ID",
] as const;

const WHATSAPP_KEYS = [
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
  "WHATSAPP_APP_SECRET",
  "WHATSAPP_VERIFY_TOKEN",
] as const;

/**
 * Every problem with the current configuration, as human-readable lines.
 * Only production is strict: local development and tests run without secrets,
 * and the app falls back to the in-memory store.
 */
export function envProblems(): string[] {
  const configuredCountry =
    optionalEnv("NEXT_PUBLIC_COUNTRY_CODE") || optionalEnv("COUNTRY_CODE");
  if (configuredCountry && isProduction() && !isCountryCode(configuredCountry)) {
    return [
      `Unknown country pack "${configuredCountry}": set NEXT_PUBLIC_COUNTRY_CODE to a registered pack code (see src/data/countries).`,
    ];
  }
  const problems: string[] = [];
  if (!isProduction()) return problems;

  if (!databaseUrl()) {
    problems.push(
      "No Postgres URL: set DATABASE_URL_POOLED (preferred) or DATABASE_URL",
    );
  }

  // A half-configured WhatsApp bot is worse than none: the webhook verifies
  // fine and then drops every message.
  const whatsappSet = WHATSAPP_KEYS.filter((key) => optionalEnv(key));
  if (whatsappSet.length > 0 && whatsappSet.length < WHATSAPP_KEYS.length) {
    const missing = WHATSAPP_KEYS.filter((key) => !optionalEnv(key));
    problems.push(`WhatsApp is half-configured; missing ${missing.join(", ")}`);
  }

  // A bot token without a webhook secret would accept unverified updates.
  const telegramSet = TELEGRAM_KEYS.filter((key) => optionalEnv(key));
  if (telegramSet.length > 0 && telegramSet.length < TELEGRAM_KEYS.length) {
    const missing = TELEGRAM_KEYS.filter((key) => !optionalEnv(key));
    problems.push(`Telegram is half-configured; missing ${missing.join(", ")}`);
  }

  // A bot token without a public key would accept unverified interactions.
  const discordSet = DISCORD_KEYS.filter((key) => optionalEnv(key));
  if (discordSet.length > 0 && discordSet.length < DISCORD_KEYS.length) {
    const missing = DISCORD_KEYS.filter((key) => !optionalEnv(key));
    problems.push(`Discord is half-configured; missing ${missing.join(", ")}`);
  }

  // Email is optional, but half-configured mail is a problem: the key alone
  // sends nothing, and the sender alone cannot send.
  const emailKey = optionalEnv("RESEND_API_KEY");
  const emailFrom = optionalEnv("EMAIL_FROM");
  if (Boolean(emailKey) !== Boolean(emailFrom)) {
    const missing = !emailKey ? "RESEND_API_KEY" : "EMAIL_FROM";
    problems.push(`Email is half-configured; missing ${missing}`);
  }

  // CRON_SECRET and ALERT_SIGNING_SECRET are optional at boot: missing them
  // must not take the site down. Cron routes fail closed with 503 until the
  // secret is set, and unsubscribe tokens fall back to a per-process random
  // secret. Set both in production.

  return problems;
}

/**
 * Throws when the production environment is incomplete. Set
 * `ENV_VALIDATION=warn` to log the problems and keep booting.
 */
export function assertEnv(): void {
  const problems = envProblems();
  if (problems.length === 0) return;
  if (optionalEnv("ENV_VALIDATION") === "warn") {
    console.error(new EnvError(problems).message);
    return;
  }
  throw new EnvError(problems);
}
