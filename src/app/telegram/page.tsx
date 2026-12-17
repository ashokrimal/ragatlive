import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";

import { BotGuidePage } from "@/components/BotGuidePage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { telegramBot } from "@/server/bot-links";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Telegram bot",
  description:
    "Learn how to use the RagatLive Telegram bot: post a blood request, check its status, close it, register as a donor and manage availability.",
  path: "/telegram",
});

export default function TelegramPage() {
  const bot = telegramBot();

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <BotGuidePage
        channel="telegram"
        icon="telegram"
        accent="bg-[#1B6E96]"
        badge="Telegram bot"
        title="Use RagatLive on Telegram."
        lead="Post a request, register as a donor and manage alerts from Telegram. The bot uses the same commands as WhatsApp, with or without a leading slash."
        action={bot ? { href: bot.href, label: `Open ${bot.handle}` } : null}
        missing="This deployment has not connected the Telegram bot yet. You can still use the website."
        steps={[
          "Open the bot link and press Start, or send /start.",
          "Find your Telegram ID: send /id to the bot and copy the number it replies with. The bot does not receive your phone number, so type your mobile number when it asks.",
          "Send /need with the blood group, hospital, city and a contact number to post a request.",
        ]}
        commands={[
          { command: "/start", what: "Open the bot and see the welcome message." },
          { command: "/help", what: "Show the command list." },
          {
            command: "/need",
            what: "Post a request. Send the blood group, units, hospital, city, urgency and contact number in one message.",
          },
          { command: "/status", what: "Show your live request and its short code." },
          { command: "/done", what: "Close your active request." },
          { command: "/donor", what: "Register as a blood donor." },
          { command: "/id", what: "Show your Telegram ID." },
          {
            command: "/link RL-XXXXXX",
            what: "Connect this Telegram chat to an existing donor account. The donor ID (RL-XXXXXX) is in the welcome message after donor registration or on your donor page. The bot sends a 6-digit code to the phone on the account, so the ID alone is not enough.",
          },
          {
            command: "/schedule Mon-Fri 09:00-17:00",
            what: "Set your weekly availability hours. Use /schedule CLEAR for any time and /schedule SHOW to see the current hours.",
          },
          { command: "/available", what: "Resume donor alerts after a pause." },
          { command: "/pause", what: "Pause donor alerts. You stay registered." },
          { command: "/donated", what: "Record a donation and start the 90-day gap." },
          { command: "/public on", what: "Show your name in the public donor directory." },
          { command: "/public off", what: "Hide your name from the directory. Alerts stay on." },
          { command: "/platform telegram", what: "Choose the channel for donor alerts: whatsapp, telegram, discord, or all." },
          { command: "/board", what: "See the live blood requests on the website. Add a district, for example /board Kathmandu, to filter." },
          { command: "/support", what: "See how to sponsor RagatLive inside Nepal and with a card." },
          { command: "/contributors", what: "See the people who built RagatLive." },
          { command: "/contribute", what: "See how to help without money: code, translations, docs or sharing." },
          { command: "/site", what: "Get the main website links in one reply." },
        ]}
        examples={[
          "/need O+ 2 units Bir Hospital Kathmandu urgent 98XXXXXXXX",
          "/donor A+ Kathmandu",
          "/link RL-7K2M9Q",
          "/link RL-7K2M9Q 123456",
          "/status",
          "/done",
          "/board Kathmandu",
          "/support",
        ]}
        notes={[
          "The bot does not get your phone number from Telegram. Type it when you post or register.",
          "Chat with the bot in a private chat; replies there are private. Do not post a phone number in a public group.",
          "Never post a number that does not belong to you.",
          "Phone numbers are hidden when a request is closed.",
          "A verification code may be needed before a number is marked verified.",
          "For a medical emergency, call the hospital or a blood bank first.",
        ]}
      />
      <SiteFooter />
    </div>
  );
}
