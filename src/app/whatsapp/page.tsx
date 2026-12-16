import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  WhatsAppPageClient,
  type WhatsAppConfigRow,
  type WhatsAppDelivery,
} from "@/components/WhatsAppPageClient";
import { alertConfig } from "@/server/alerts";
import { discordBotInvite, whatsappBot } from "@/server/bot-links";
import { getAlertDeliverySummary } from "@/server/db";

/**
 * WhatsApp entry point.
 *
 * Only a configured number is ever shown. There is no simulated chat here and
 * no stand-in number: either the real bot is connected and we show its number,
 * or the page says so plainly and points at the web flow that works today.
 * All user-facing text lives in the `whatsappPage` part of the dictionaries.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "WhatsApp bot",
  description:
    "Post a blood request, register as a donor, or close a request with DONE from WhatsApp. This page shows the live bot number and the messages it understands.",
  path: "/whatsapp",
});

export default async function WhatsAppPage() {
  const bot = whatsappBot();
  const alerts = alertConfig();

  let delivery: WhatsAppDelivery | null = null;
  try {
    const summary = await getAlertDeliverySummary();
    delivery = {
      tracked: summary.tracked,
      sent: summary.sent,
      delivered: summary.delivered,
      read: summary.read,
      failed: summary.failed,
      pending: summary.pending,
    };
  } catch {
    delivery = null;
  }

  // Configuration status, surfaced as booleans only — never secret values.
  const config: WhatsAppConfigRow[] = [
    { key: "webhook", ok: Boolean(process.env.WHATSAPP_APP_SECRET?.trim()) },
    { key: "verify", ok: Boolean(process.env.WHATSAPP_VERIFY_TOKEN?.trim()) },
    { key: "access", ok: Boolean(process.env.WHATSAPP_ACCESS_TOKEN?.trim()) },
    {
      key: "phoneId",
      ok: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()),
    },
    { key: "botNumber", ok: bot !== null },
    { key: "alerts", ok: alerts.configured },
  ];

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <WhatsAppPageClient
        bot={bot}
        discordInvite={discordBotInvite()}
        config={config}
        alerts={{
          template: alerts.template,
          language: alerts.language,
          maxPerRequest: alerts.maxPerRequest,
        }}
        delivery={delivery}
      />
      <SiteFooter />
    </div>
  );
}
