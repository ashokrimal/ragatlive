import { NextResponse } from "next/server";
import { alertConfig } from "@/lib/alerts";
import { pingDatabase } from "@/lib/db";

/**
 * Liveness + readiness probe.
 *
 * 200 when the database answers, 503 when it does not. Everything else is
 * reported as a boolean so monitoring can alert on configuration drift without
 * ever exposing a credential.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const database = await pingDatabase();
  const alerts = alertConfig();
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
  const botNumberConfigured =
    (process.env.WHATSAPP_BOT_NUMBER ?? "").replace(/\D/g, "").length >= 10;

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
