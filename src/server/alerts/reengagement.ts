import {
  listReengagementCandidates,
  markDonorReengagementSent,
  type ReengagementCandidate,
  type ReengagementChannel,
} from "@/server/db";
import { DONOR_REENGAGEMENT } from "@/server/donor-freshness";
import { sendTelegramMessage } from "@/features/telegram/client";
import { telegramChatId } from "@/features/telegram/alerts";
import { sendDiscordMessage } from "@/features/discord/alerts";
import { sendWhatsAppTemplate } from "@/features/whatsapp/client";
import { dictionaries, fill, isLang, type Lang } from "@/shared/i18n";

/**
 * Donor re-engagement reminders.
 *
 * A donor who has not confirmed availability for a long gap and is past the
 * 90-day donation cooldown gets one reminder. The rules live in
 * `isDueForReengagement()` in `src/server/donor-freshness.ts`: paused alerts,
 * quiet hours, active cooldowns, stale donors and a repeat cap all exclude the
 * donor. The cron route `/api/cron/donor-refresh` runs this sweep.
 */

export const REENGAGEMENT_TEMPLATE_VAR = "WHATSAPP_REENGAGEMENT_TEMPLATE";
export const REENGAGEMENT_LANGUAGE_VAR = "WHATSAPP_REENGAGEMENT_TEMPLATE_LANG";
export const REENGAGEMENT_MAX_VAR = "REENGAGEMENT_MAX_PER_RUN";

export const DEFAULT_REENGAGEMENT_LANGUAGE = "en";
export const DEFAULT_REENGAGEMENT_MAX = 25;

export interface ReengagementConfig {
  template: string | null;
  language: string;
  whatsappReady: boolean;
  telegramReady: boolean;
  discordReady: boolean;
  maxPerRun: number;
}

function envInt(name: string, fallback: number, min: number, max: number): number {
  const parsed = Number(process.env[name] ?? fallback);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function reengagementConfig(): ReengagementConfig {
  const template = (process.env[REENGAGEMENT_TEMPLATE_VAR] ?? "").trim() || null;
  const language =
    (process.env[REENGAGEMENT_LANGUAGE_VAR] ?? "").trim() ||
    DEFAULT_REENGAGEMENT_LANGUAGE;
  const whatsappReady = Boolean(
    template &&
      process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
  return {
    template,
    language,
    whatsappReady,
    telegramReady: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
    discordReady: Boolean(process.env.DISCORD_BOT_TOKEN?.trim()),
    maxPerRun: envInt(
      REENGAGEMENT_MAX_VAR,
      DEFAULT_REENGAGEMENT_MAX,
      1,
      100,
    ),
  };
}

export function reengagementLang(language: string): Lang {
  const code = language.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return isLang(code) ? code : "en";
}

export function reengagementMessage(
  origin: string,
  language: string = DEFAULT_REENGAGEMENT_LANGUAGE,
): string {
  const dict = dictionaries[reengagementLang(language)].reengagement;
  return fill(dict.message, { url: `${origin.replace(/\/+$/, "")}/donor` });
}

/** The approved WhatsApp template must expect one body parameter: the donor URL. */
export function buildReengagementParams(origin: string): string[] {
  return [`${origin.replace(/\/+$/, "")}/donor`];
}

export interface ReengagementSenders {
  sendWhatsApp: (candidate: ReengagementCandidate, origin: string) => Promise<boolean>;
  sendTelegram: (candidate: ReengagementCandidate, origin: string) => Promise<boolean>;
  sendDiscord: (candidate: ReengagementCandidate, origin: string) => Promise<boolean>;
}

export function defaultReengagementSenders(
  config: ReengagementConfig = reengagementConfig(),
): ReengagementSenders {
  return {
    sendWhatsApp: async (candidate, origin) => {
      if (!config.whatsappReady || !config.template) return false;
      const to = candidate.waId ?? candidate.phone;
      const result = await sendWhatsAppTemplate(
        to,
        config.template,
        config.language,
        buildReengagementParams(origin),
      ).catch(() => ({ ok: false, messageId: null }));
      return result.ok;
    },
    sendTelegram: async (candidate, origin) => {
      const waId = candidate.waId?.startsWith("tg:")
        ? candidate.waId
        : candidate.telegramUserId
          ? `tg:${candidate.telegramUserId}`
          : null;
      const chatId = telegramChatId(waId);
      if (chatId === null) return false;
      return sendTelegramMessage(
        chatId,
        reengagementMessage(origin, config.language),
      );
    },
    sendDiscord: async (candidate, origin) =>
      sendDiscordMessage(
        candidate.discordUserId,
        reengagementMessage(origin, config.language),
      ),
  };
}

function channelReady(
  channel: ReengagementChannel,
  config: ReengagementConfig,
  sendersInjected: boolean,
): boolean {
  if (sendersInjected) return true;
  if (channel === "WHATSAPP") return config.whatsappReady;
  if (channel === "TELEGRAM") return config.telegramReady;
  return config.discordReady;
}

export interface ReengagementResult {
  candidates: number;
  sent: number;
  failed: number;
  skipped: number;
  policy: typeof DONOR_REENGAGEMENT;
}

export async function runDonorReengagement(
  origin: string,
  deps: {
    now?: number;
    config?: ReengagementConfig;
    senders?: ReengagementSenders;
  } = {},
): Promise<ReengagementResult> {
  const now = deps.now ?? Date.now();
  const config = deps.config ?? reengagementConfig();
  const senders = deps.senders ?? defaultReengagementSenders(config);
  const sendersInjected = deps.senders !== undefined;
  const candidates = await listReengagementCandidates(config.maxPerRun, now);

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const candidate of candidates) {
    // One reminder per donor: use the first linked transport that is ready.
    const channel = candidate.channels.find((item) =>
      channelReady(item, config, sendersInjected),
    );
    if (!channel) {
      skipped += 1;
      continue;
    }
    const send =
      channel === "WHATSAPP"
        ? senders.sendWhatsApp
        : channel === "TELEGRAM"
          ? senders.sendTelegram
          : senders.sendDiscord;
    const ok = await send(candidate, origin).catch(() => false);
    if (ok) {
      sent += 1;
      await markDonorReengagementSent(candidate.phone, now).catch(() => undefined);
    } else {
      failed += 1;
    }
  }

  return {
    candidates: candidates.length,
    sent,
    failed,
    skipped,
    policy: DONOR_REENGAGEMENT,
  };
}
