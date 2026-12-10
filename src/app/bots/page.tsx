import type { Metadata } from "next";

import { BotsPageClient } from "@/components/BotsPageClient";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  discordBotInvite,
  telegramBot,
  whatsappBot,
} from "@/server/bot-links";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bot channels",
  description:
    "Use RagatLive on WhatsApp, Telegram or Discord. Post a blood request, close it, register as a donor and manage availability from the chat you already use.",
};

export default function BotsPage() {
  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <BotsPageClient
        links={{
          whatsapp: whatsappBot(),
          telegram: telegramBot(),
          discord: discordBotInvite(),
        }}
      />
      <SiteFooter />
    </div>
  );
}
