import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";

import { BotGuidePage } from "@/components/BotGuidePage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { discordBotInvite } from "@/server/bot-links";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Discord bot",
  description:
    "Learn how to use the RagatLive Discord bot: invite it to a server and use slash commands to post a blood request, register as a donor and manage alerts.",
  path: "/discord",
});

export default function DiscordPage() {
  const invite = discordBotInvite();

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <BotGuidePage
        channel="discord"
        icon="discord"
        accent="bg-[#5865F2]"
        badge="Discord bot"
        title="Use RagatLive on Discord."
        lead="Discord needs a server admin today. If you manage a server, invite the bot and use slash commands. If you do not, ask a server admin to add the bot, then use the commands in that server."
        action={
          invite
            ? { href: invite, label: "Invite bot (server admin)" }
            : null
        }
        missing="This deployment has not set DISCORD_APPLICATION_ID yet, so there is no invite link. Discord needs a server admin today. You can still use the website."
        steps={[
          "You need permission to manage a Discord server to add the bot. If you do not manage a server, ask a server admin.",
          "Open the invite link and choose a server where you can manage the bot.",
          "Approve the permissions. The bot needs to send replies and register slash commands. It only reads slash commands and replies to its own messages and support threads, not normal chat.",
          "In any channel, type /help to see the commands. Discord shows them as you type.",
        ]}
        commands={[
          { command: "/need message:", what: "Post a request. Put the blood group, units, hospital, city, urgency and contact number in the message.", group: "Emergency" },
          { command: "/status", what: "Show your live request.", group: "Emergency" },
          { command: "/done", what: "Close your active request.", group: "Emergency" },
          { command: "/available", what: "Resume donor alerts. Works once this Discord account is linked to a donor.", group: "Donor alerts" },
          { command: "/pause", what: "Pause donor alerts. Works once this Discord account is linked to a donor.", group: "Donor alerts" },
          { command: "/donated", what: "Record a donation and start the 90-day gap. Works once this Discord account is linked to a donor.", group: "Donor alerts" },
          { command: "/platform platform:", what: "Choose the channel for donor alerts: whatsapp, telegram, discord, or all.", group: "Donor alerts" },
          { command: "/board district:", what: "See the live blood requests on the website. Add a district, for example Kathmandu, to filter.", group: "Donor alerts" },
          { command: "/help", what: "Show what the bot can do.", group: "Account and device" },
          { command: "/donor", what: "Register as a donor. Required: phone, blood_group and district. Optional: city, name and public.", group: "Account and device" },
          { command: "/link donor_id:", what: "Connect this Discord account to an existing donor. The bot sends a 6-digit code to the phone on the account; run the command again with code: to finish.", group: "Account and device" },
          { command: "/schedule value:", what: "Set your weekly availability hours, for example Mon-Fri 09:00-17:00. Use CLEAR for any time and SHOW to see the current hours.", group: "Account and device" },
          { command: "/public state:", what: "Show or hide your public donor profile. Use state on or off.", group: "Account and device" },
          { command: "/support", what: "See how to sponsor RagatLive inside Nepal and with a card.", group: "Support and contribute" },
          { command: "/contributors", what: "See the people who built RagatLive.", group: "Support and contribute" },
          { command: "/contribute", what: "See how to help without money: code, translations, docs or sharing.", group: "Support and contribute" },
          { command: "/site", what: "Get the main website links in one reply.", group: "Support and contribute" },
        ]}
        examples={[
          "/need message: O+ 2 units Bir Hospital Kathmandu urgent 98XXXXXXXX",
          "/donor phone: 98XXXXXXXX blood_group: O+ district: Kathmandu",
          "/link donor_id: RL-7K2M9Q",
          "/link donor_id: RL-7K2M9Q code: 123456",
          "/public state: on",
          "/done",
          "/board district: Kathmandu",
          "/support",
        ]}
        notes={[
          "Discord needs a server admin today. A regular donor can use the bot only after an admin adds it to a server.",
          "Discord does not give the bot your phone number, so type it when you post or register.",
          "Only add the bot to a server you manage or trust.",
          "Replies in a server channel are visible to everyone in that channel, so do not post a phone number there.",
          "Do not post someone else's phone number.",
          "Contact details are hidden when a request is closed.",
          "For a medical emergency, call the hospital or a blood bank first.",
        ]}
      />
      <SiteFooter />
    </div>
  );
}
