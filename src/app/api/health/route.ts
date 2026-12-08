import { NextResponse } from "next/server";
import { alertConfig } from "@/server/alerts";
import {
  getAlertDeliverySummary,
  getEmailAlertDeliverySummary,
  pingDatabase,
} from "@/server/db";
import { emailAlertConfig } from "@/server/email/client";

/**
 * Liveness + readiness probe.
 *
 * 200 when the database answers, 503 when it does not. Everything else is
 * reported as a boolean or an aggregate so monitoring can alert on
 * configuration drift or failing donor alerts without ever exposing a
 * credential, a phone number or a message body.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const database = await pingDatabase();
  const alerts = alertConfig();
  const emailAlerts = emailAlertConfig();
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
  const botNumberConfigured =
    (process.env.WHATSAPP_BOT_NUMBER ?? "").replace(/\D/g, "").length >= 10;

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

  return NextResponse.json(
    {
      status: ok ? "ok" : "degraded",
      checks: {
        database: {
          ok: database.ok,
          latencyMs: database.latencyMs,
          ...(database.ok ? {} : { error: database.error }),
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
          fromConfigured: Boolean(emailAlerts.from),
          maxPerRequest: emailAlerts.maxPerRequest,
          ...(emailDelivery ? { delivery: emailDelivery } : {}),
        },
        cronSecretConfigured: Boolean(process.env.CRON_SECRET?.trim()),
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
