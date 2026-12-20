import { NextResponse } from "next/server";
import { alertConfig } from "@/server/alerts";
import { whatsappBot } from "@/server/bot-links";
import {
  getAlertDeliverySummary,
  getEmailAlertDeliverySummary,
  pingDatabase,
  poolStats,
} from "@/server/db";
import { emailAlertConfig, emailDeliveryMode } from "@/server/email/client";
import { resendWebhookConfigured } from "@/server/email/webhook";
import { getSmsFailedSendCount, isSmsConfigured } from "@/server/sms";
import { getBotMetrics, safeErrorName } from "@/server/metrics";
import { bearerMatches } from "@/server/auth/cron";

/**
 * Liveness + readiness probe.
 *
 * 200 when the database answers, 503 when it does not. Everything else is
 * reported as a boolean or an aggregate so monitoring can alert on
 * configuration drift or failing donor alerts without ever exposing a
 * credential, a phone number or a message body.
 *
 * The detailed bot-metrics breakdown (per-command counts and recent-error
 * entries) is operator data, so it is included only when the caller presents
 * the admin secret as `Authorization: Bearer <REPORTS_SECRET|CRON_SECRET>`.
 * Unauthenticated callers get only aggregate verification totals and a
 * recent-error count. The secret is never accepted via `?token=`: query
 * strings are logged in server logs, browser history and referer headers, so
 * a credential must not travel there.
 */
export const dynamic = "force-dynamic";

function botMetricsAuthorized(request?: Request): boolean {
  if (!request) return false;
  const secrets = [
    process.env.REPORTS_SECRET?.trim(),
    process.env.CRON_SECRET?.trim(),
  ].filter((secret): secret is string => Boolean(secret));
  if (secrets.length === 0) return false;

  const auth = request.headers.get("authorization");
  return secrets.some((secret) => bearerMatches(auth, secret));
}

export async function GET(request?: Request) {
  const database = await pingDatabase();
  const alerts = alertConfig();
  const emailAlerts = emailAlertConfig();
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
  const botNumberConfigured = whatsappBot() !== null;

  const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const telegramWebhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const discordBotToken = process.env.DISCORD_BOT_TOKEN?.trim();
  const discordPublicKey = process.env.DISCORD_PUBLIC_KEY?.trim();
  const discordApplicationId = process.env.DISCORD_APPLICATION_ID?.trim();

  // Ask Telegram for the current webhook state. This is best-effort: a network
  // failure here must not make a healthy deployment look degraded.
  let telegramWebhook: {
    url?: string;
    pendingUpdateCount?: number;
    lastErrorMessage?: string;
    lastErrorDate?: string;
    error?: string;
  } | null = null;
  if (telegramBotToken) {
    try {
      const response = await fetch(
        `https://api.telegram.org/bot${telegramBotToken}/getWebhookInfo`,
        { signal: AbortSignal.timeout(3000) },
      );
      const json = (await response.json()) as {
        ok?: boolean;
        result?: {
          url?: string;
          pending_update_count?: number;
          last_error_message?: string;
          last_error_date?: number;
        };
        description?: string;
      };
      if (response.ok && json.ok && json.result) {
        telegramWebhook = {
          url: json.result.url,
          pendingUpdateCount: json.result.pending_update_count,
          lastErrorMessage: json.result.last_error_message,
          lastErrorDate: json.result.last_error_date
            ? new Date(json.result.last_error_date * 1000).toISOString()
            : undefined,
        };
      } else {
        telegramWebhook = { error: json.description ?? "Telegram request failed." };
      }
    } catch (error) {
      telegramWebhook = { error: safeErrorName(error as Error) };
    }
  }

  // Counts only: delivered / read / failed / pending per tracked alert. A
  // failure here must not turn a healthy database into a 503.
  const [delivery, emailDelivery] = database.ok
    ? await Promise.all([
        getAlertDeliverySummary().catch((error) => {
          console.error(
            "[ragatlive] alert delivery summary failed",
            (error as Error).message,
          );
          return null;
        }),
        getEmailAlertDeliverySummary().catch((error) => {
          console.error(
            "[ragatlive] email alert delivery summary failed",
            (error as Error).message,
          );
          return null;
        }),
      ])
    : [null, null];

  const ok = database.ok;
  const botMetrics = getBotMetrics();
  const bot = botMetricsAuthorized(request)
    ? botMetrics
    : {
        verifications: botMetrics.verifications,
        recentErrorCount: botMetrics.recentErrors.length,
      };

  return NextResponse.json(
    {
      status: ok ? "ok" : "degraded",
      checks: {
        database: {
          ok: database.ok,
          mode: database.mode,
          latencyMs: database.latencyMs,
          ...(database.ok ? {} : { error: database.error }),
          ...(poolStats() ? { pool: poolStats() } : {}),
        },
        whatsapp: {
          configured: whatsappConfigured,
          botNumberConfigured,
        },
        donorAlerts: {
          configured: alerts.configured,
          template: alerts.template,
          language: alerts.language,
          maxPerRequest: alerts.maxPerRequest,
          ...(delivery ? { delivery } : {}),
        },
        donorEmailAlerts: {
          configured: emailAlerts.configured,
          deliveryMode: emailDeliveryMode(),
          testMode: Boolean(emailAlerts.testRecipient),
          webhookConfigured: resendWebhookConfigured(),
          fromConfigured: Boolean(emailAlerts.from),
          maxPerRequest: emailAlerts.maxPerRequest,
          ...(emailDelivery ? { delivery: emailDelivery } : {}),
        },
        sms: {
          configured: isSmsConfigured(),
          failedSends: getSmsFailedSendCount(),
        },
        cronSecretConfigured: Boolean(process.env.CRON_SECRET?.trim()),
        telegram: {
          botTokenConfigured: Boolean(telegramBotToken),
          webhookSecretConfigured: Boolean(telegramWebhookSecret),
          ...(telegramWebhook ?? {}),
        },
        discord: {
          botTokenConfigured: Boolean(discordBotToken),
          publicKeyConfigured: Boolean(discordPublicKey),
          applicationIdConfigured: Boolean(discordApplicationId),
        },
        bot,
      },
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev",
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    {
      status: ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
