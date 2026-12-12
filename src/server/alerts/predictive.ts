import {
  buildDemandForecast,
  FORECAST_DEFAULT_HORIZON_DAYS,
  FORECAST_LOOKBACK_DAYS,
  PREDICTIVE_ALERT_CAPS,
  type PredictiveAlertCaps,
} from "@/shared/demand-forecast";
import {
  claimPredictiveAlerts,
  getPredictiveAlertMetrics,
  listPredictiveCandidates,
  listRequestHistoryForForecast,
  markPredictiveAlert,
  saveDemandForecasts,
  type PredictiveAlertCandidate,
  type PredictiveAlertMetrics,
  type PredictiveChannel,
  type SavedDemandForecast,
} from "@/server/db";
import { sendTelegramMessage } from "@/features/telegram/client";
import { telegramChatId } from "@/features/telegram/alerts";
import { sendDiscordMessage } from "@/features/discord/alerts";
import { sendWhatsAppTemplate } from "@/features/whatsapp/client";
import { dictionaries, fill, isLang, type Lang } from "@/shared/i18n";

/**
 * Predictive shortage alerts.
 *
 * A weekly aggregation job (`runDemandForecastJob`) forecasts demand by
 * district and blood group from historical requests, saves the snapshot,
 * and pre-alerts donors who opted in (`predictive_opt_in`) when a cell is
 * spiking. Donors are matched on compatibility, availability, the 90-day
 * cooldown and their district/blood-group preferences, and the frequency
 * caps in `PREDICTIVE_ALERT_CAPS` apply on top: at most one predictive
 * alert every `minIntervalDays`, at most `maxPerWindow` per window.
 *
 * WhatsApp business-initiated messages need an approved template
 * (`WHATSAPP_PREDICTIVE_TEMPLATE`); Telegram and Discord donors already
 * talk to the bot, so they get a plain message. A channel with no working
 * transport is skipped, never claimed or recorded as sent.
 */

export const PREDICTIVE_TEMPLATE_VAR = "WHATSAPP_PREDICTIVE_TEMPLATE";
export const PREDICTIVE_LANGUAGE_VAR = "WHATSAPP_PREDICTIVE_TEMPLATE_LANG";
export const PREDICTIVE_MAX_PER_FORECAST_VAR = "PREDICTIVE_ALERT_MAX_PER_FORECAST";
export const PREDICTIVE_MIN_INTERVAL_VAR = "PREDICTIVE_ALERT_MIN_INTERVAL_DAYS";
export const PREDICTIVE_MAX_PER_WINDOW_VAR = "PREDICTIVE_ALERT_MAX_PER_WINDOW";

export const DEFAULT_PREDICTIVE_LANGUAGE = "en";
export const DEFAULT_PREDICTIVE_MAX_PER_FORECAST = 25;

export interface PredictiveConfig {
  template: string | null;
  language: string;
  whatsappReady: boolean;
  telegramReady: boolean;
  discordReady: boolean;
  maxPerForecast: number;
  caps: PredictiveAlertCaps;
}

function envInt(name: string, fallback: number, min: number, max: number): number {
  const parsed = Number(process.env[name] ?? fallback);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function predictiveConfig(): PredictiveConfig {
  const template = (process.env[PREDICTIVE_TEMPLATE_VAR] ?? "").trim() || null;
  const language =
    (process.env[PREDICTIVE_LANGUAGE_VAR] ?? "").trim() ||
    DEFAULT_PREDICTIVE_LANGUAGE;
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
    maxPerForecast: envInt(
      PREDICTIVE_MAX_PER_FORECAST_VAR,
      DEFAULT_PREDICTIVE_MAX_PER_FORECAST,
      1,
      100,
    ),
    caps: {
      ...PREDICTIVE_ALERT_CAPS,
      minIntervalDays: envInt(
        PREDICTIVE_MIN_INTERVAL_VAR,
        PREDICTIVE_ALERT_CAPS.minIntervalDays,
        1,
        90,
      ),
      maxPerWindow: envInt(
        PREDICTIVE_MAX_PER_WINDOW_VAR,
        PREDICTIVE_ALERT_CAPS.maxPerWindow,
        1,
        10,
      ),
    },
  };
}

/**
 * The approved template must expect three body parameters, in order:
 *   {{1}} district, {{2}} blood group, {{3}} donor page link
 */
export function buildPredictiveParams(
  forecast: SavedDemandForecast,
  origin: string,
): string[] {
  return [forecast.district, forecast.bloodGroup, `${origin}/donors`];
}

/**
 * The predictive config language is a WhatsApp template language such as
 * "en_US" or "ne"; Telegram/Discord messages use the matching dictionary,
 * falling back to English for any language without one.
 */
export function predictiveLang(language: string): Lang {
  const code = language.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return isLang(code) ? code : "en";
}

export function predictiveMessage(
  forecast: SavedDemandForecast,
  origin: string,
  language: string = DEFAULT_PREDICTIVE_LANGUAGE,
): string {
  const dict = dictionaries[predictiveLang(language)].predictiveAlert;
  const vars = {
    bloodGroup: forecast.bloodGroup,
    district: forecast.district,
    count: forecast.predictedRequests,
    url: `${origin}/donors`,
  };
  return [
    fill(
      forecast.predictedRequests === 1 ? dict.demandOne : dict.demand,
      vars,
    ),
    fill(dict.checkAvailability, vars),
    dict.replyPrompt,
  ].join("\n");
}

export interface PredictiveSenders {
  sendTelegram: (
    candidate: PredictiveAlertCandidate,
    forecast: SavedDemandForecast,
    origin: string,
  ) => Promise<boolean>;
  sendDiscord: (
    candidate: PredictiveAlertCandidate,
    forecast: SavedDemandForecast,
    origin: string,
  ) => Promise<boolean>;
  sendWhatsApp: (
    candidate: PredictiveAlertCandidate,
    forecast: SavedDemandForecast,
    origin: string,
  ) => Promise<boolean>;
}

export function defaultPredictiveSenders(
  config: PredictiveConfig = predictiveConfig(),
): PredictiveSenders {
  return {
    sendTelegram: async (candidate, forecast, origin) => {
      const chatId = telegramChatId(candidate.waId);
      if (chatId === null) return false;
      return sendTelegramMessage(
        chatId,
        predictiveMessage(forecast, origin, config.language),
      );
    },
    sendDiscord: async (candidate, forecast, origin) =>
      sendDiscordMessage(
        candidate.discordUserId,
        predictiveMessage(forecast, origin, config.language),
      ),
    sendWhatsApp: async (candidate, forecast, origin) => {
      if (!config.whatsappReady || !config.template) return false;
      const to = candidate.waId ?? candidate.phone;
      const result = await sendWhatsAppTemplate(
        to,
        config.template,
        config.language,
        buildPredictiveParams(forecast, origin),
      ).catch(() => ({ ok: false, messageId: null }));
      return result.ok;
    },
  };
}

function channelReady(
  channel: PredictiveChannel,
  config: PredictiveConfig,
  sendersInjected: boolean,
): boolean {
  // Tests inject senders for every transport; production readiness comes
  // from the config so an unconfigured channel is never claimed.
  if (sendersInjected) return true;
  if (channel === "WHATSAPP") return config.whatsappReady;
  if (channel === "TELEGRAM") return config.telegramReady;
  return config.discordReady;
}

export interface PredictiveDispatchResult {
  forecasts: number;
  spikes: number;
  candidates: number;
  claimed: number;
  sent: number;
  failed: number;
  metrics: PredictiveAlertMetrics;
}

export async function dispatchPredictiveAlerts(
  forecasts: SavedDemandForecast[],
  origin: string,
  deps: {
    now?: number;
    config?: PredictiveConfig;
    senders?: PredictiveSenders;
  } = {},
): Promise<PredictiveDispatchResult> {
  const now = deps.now ?? Date.now();
  const config = deps.config ?? predictiveConfig();
  const senders = deps.senders ?? defaultPredictiveSenders(config);
  const sendersInjected = deps.senders !== undefined;
  const spikes = forecasts.filter((f) => f.isSpike);

  let candidatesCount = 0;
  let claimedCount = 0;
  let sent = 0;
  let failed = 0;

  for (const forecast of spikes) {
    const candidates = await listPredictiveCandidates(
      forecast,
      config.maxPerForecast,
      config.caps,
      now,
    );
    const eligible = candidates.filter((candidate) =>
      channelReady(candidate.channel, config, sendersInjected),
    );
    candidatesCount += eligible.length;
    if (eligible.length === 0) continue;

    const claimed = new Set(
      (
        await claimPredictiveAlerts(
          forecast,
          eligible.map((c) => ({ phone: c.phone, channel: c.channel })),
        )
      ).map((item) => `${item.phone}:${item.channel}`),
    );
    const targets = eligible.filter((c) =>
      claimed.has(`${c.phone}:${c.channel}`),
    );
    claimedCount += targets.length;

    for (const candidate of targets) {
      const send =
        candidate.channel === "TELEGRAM"
          ? senders.sendTelegram
          : candidate.channel === "DISCORD"
            ? senders.sendDiscord
            : senders.sendWhatsApp;
      const ok = await send(candidate, forecast, origin).catch(() => false);
      if (ok) sent += 1;
      else failed += 1;
      await markPredictiveAlert(
        forecast.id,
        candidate.phone,
        candidate.channel,
        ok,
        ok ? undefined : "Predictive alert transport did not accept the message",
      ).catch(() => undefined);
    }
  }

  return {
    forecasts: forecasts.length,
    spikes: spikes.length,
    candidates: candidatesCount,
    claimed: claimedCount,
    sent,
    failed,
    metrics: await getPredictiveAlertMetrics(),
  };
}

export interface DemandForecastJobResult extends PredictiveDispatchResult {
  generatedAt: string;
  horizonDays: number;
}

/**
 * The aggregation job: forecast demand from historical requests, persist
 * the snapshot, then pre-alert opted-in donors for spiking cells. Safe to
 * run twice: claims are unique per forecast snapshot and the frequency
 * caps stop a second run the same day from re-alerting anyone.
 */
export async function runDemandForecastJob(
  origin: string,
  deps: {
    now?: number;
    horizonDays?: number;
    config?: PredictiveConfig;
    senders?: PredictiveSenders;
  } = {},
): Promise<DemandForecastJobResult> {
  const now = deps.now ?? Date.now();
  const horizonDays = deps.horizonDays ?? FORECAST_DEFAULT_HORIZON_DAYS;
  const since = new Date(
    now - FORECAST_LOOKBACK_DAYS * 86_400_000,
  ).toISOString();
  const history = await listRequestHistoryForForecast(since);
  const forecasts = buildDemandForecast(history, { now, horizonDays });
  const saved = await saveDemandForecasts(forecasts);
  const dispatch = await dispatchPredictiveAlerts(saved, origin, {
    now,
    config: deps.config,
    senders: deps.senders,
  });
  return {
    ...dispatch,
    generatedAt: new Date(now).toISOString(),
    horizonDays,
  };
}
