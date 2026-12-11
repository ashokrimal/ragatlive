import {
  getDonorByCode,
  getDonorByDiscordId,
  getDonorByPhone,
  markDonorDonatedById,
  registerDonor,
  setDonorAvailabilityById,
  setDonorDiscordId,
  setDonorVisibilityById,
  updateDonorAlertPreferences,
  updateDonorAlertPreferencesById,
} from "@/server/db";
import {
  isBloodGroup,
  normalizePhone,
} from "@/shared/utils";
import type { BloodGroup } from "@/shared/types";
import { handleIncomingMessage } from "@/features/whatsapp/handlers";

/**
 * Discord slash commands.
 *
 * Discord ids are namespaced `dc:<id>` so the shared bot brain can hold a
 * requester session for `/need` without confusing it with a phone number.
 * Donor account commands take the registered phone number explicitly, because
 * Discord does not expose one.
 */

export interface DiscordOption {
  name: string;
  value?: string | boolean;
}

export interface DiscordInteraction {
  id: string;
  type: number;
  data?: {
    name?: string;
    options?: DiscordOption[];
  };
  member?: { user?: { id?: string; username?: string } };
  user?: { id?: string; username?: string };
}

const HELP = [
  "**RagatLive** — blood requests on Discord.",
  "",
  "• `/need message:` post a request, e.g. `O+ 2 units Lumbini Hospital Butwal urgent 98XXXXXXXX`",
  "• `/status` — your live request",
  "• `/done` — close your active request",
  "• `/donor` — register as a donor (phone, blood group, district)",
  "• `/link donor_id:` — connect this Discord account to an existing donor",
  "• `/available` / `/pause` — toggle matching (linked donors only)",
  "• `/donated` — start the 90-day cooldown and add a certificate donation",
  "• `/public on|off` — appear in the donor directory",
].join("\n");

function options(data: DiscordInteraction["data"]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const option of data?.options ?? []) {
    if (typeof option.value === "string") out[option.name] = option.value.trim();
    if (typeof option.value === "boolean") {
      out[option.name] = option.value ? "true" : "false";
    }
  }
  return out;
}

export function discordSenderId(userId: string): string {
  return `dc:${userId}`;
}

function truncate(text: string): string {
  return text.length > 1900 ? `${text.slice(0, 1897)}...` : text;
}

export async function handleDiscordInteraction(
  interaction: DiscordInteraction,
  origin: string,
): Promise<string> {
  const user = interaction.member?.user ?? interaction.user;
  const userId = user?.id;
  const data = interaction.data;
  const name = data?.name ?? "";
  const args = options(data);

  if (!userId) return "I could not identify your Discord account.";

  if (name === "help" || name === "") return HELP;

  if (name === "need") {
    const message = args.message ?? "";
    if (!message) return "Add a message, for example: `O+ 2 units Bir Hospital Kathmandu 98XXXXXXXX`.";
    const result = await handleIncomingMessage(
      discordSenderId(userId),
      message,
      origin,
    );
    return truncate(result.replies.join("\n\n"));
  }

  if (name === "status" || name === "done") {
    const result = await handleIncomingMessage(
      discordSenderId(userId),
      name,
      origin,
    );
    return truncate(result.replies.join("\n\n"));
  }

  if (name === "link") {
    const code = (args.donor_id ?? "").trim().toUpperCase();
    if (!code) return "Enter your donor ID, for example `RL-7K2M9Q`.";
    const donor = await getDonorByCode(code);
    if (!donor) {
      return "No donor found with that ID. Check the ID from your registration and try again.";
    }
    const updated = await setDonorDiscordId(code, userId);
    if (!updated) return "Could not link this Discord account. Try again.";
    return truncate(
      [
        `✅ Linked to donor **${updated.donorCode}** (${updated.bloodGroup}, ${updated.district}).`,
        "You can now use `/available`, `/pause`, `/donated`, `/public`, and `/platform` from Discord.",
      ].join("\n\n"),
    );
  }

  if (name === "donor") {
    const phone = normalizePhone(args.phone ?? "");
    const bloodGroup = (args.blood_group ?? "").toUpperCase();
    const district = args.district ?? "";
    const city = args.city || district;
    const donorName = args.name || user?.username || "Volunteer donor";

    if (!phone) return "Enter a valid Nepali mobile number, for example `+9779812345678`.";
    if (!isBloodGroup(bloodGroup)) return "Choose a valid blood group (A+, O-, AB+, ...).";
    if (!district) return "Add your district, for example `Kathmandu`.";

    const donor = await registerDonor({
      name: donorName,
      bloodGroup: bloodGroup as BloodGroup,
      phone,
      city,
      district,
      discordUserId: userId,
      publicListed: args.public === "true",
    });

    return truncate(
      [
        `Thank you, ${donor.name}. You are registered as an **${donor.bloodGroup}** donor in ${donor.city}, ${donor.district}.`,
        `Your donor ID is **${donor.donorCode}**. Save it to link Telegram or another Discord account with \`/link\`.`,
        "Your phone number stays private and is never shown on the site.",
        donor.publicListed
          ? `You are in the public donor directory: ${origin}/donors`
          : `Want a public profile and certificate? Use \`/public\` with your phone, or register at ${origin}/donor`,
      ].join("\n\n"),
    );
  }

  if (name === "available" || name === "pause" || name === "donated" || name === "public") {
    const linked = await getDonorByDiscordId(userId);
    const donor = linked;
    if (!donor) {
      return "register first with `/donor` to link your account. Your phone number is never needed in a public channel.";
    }

    if (name === "available") {
      await setDonorAvailabilityById(donor.id, true);
      return "You are available for matching again. Thank you.";
    }
    if (name === "pause") {
      await setDonorAvailabilityById(donor.id, false);
      return "Matching paused. Use `/available` when you are ready to donate.";
    }
    if (name === "donated") {
      const updated = await markDonorDonatedById(donor.id);
      return `Recorded. Your 90-day cooldown starts now. Certificates: ${origin}/donors/${updated?.id ?? donor.id}`;
    }

    const on = args.state === "on" || args.state === "true";
    const updated = await setDonorVisibilityById(donor.id, on);
    return on
      ? `You are now in the public donor directory: ${origin}/donors/${updated?.id ?? donor.id}. Your phone stays private.`
      : "You are hidden from the donor directory. Alerts are unchanged.";
  }

  if (name === "platform") {
    const linked = await getDonorByDiscordId(userId);
    const donor = linked;
    if (!donor) {
      return "register first with `/donor` to link your account. Your phone number is never needed in a public channel.";
    }

    const raw = (args.platform ?? "").toLowerCase();
    const alertPlatform =
      raw === "whatsapp"
        ? "WHATSAPP"
        : raw === "telegram"
          ? "TELEGRAM"
          : raw === "discord"
            ? "DISCORD"
            : raw === "all" || raw === "any" || raw === "none"
              ? null
              : undefined;
    if (alertPlatform === undefined) {
      return "Choose a platform: whatsapp, telegram, discord, or all.";
    }

    const updated = await updateDonorAlertPreferencesById(donor.id, { alertPlatform });
    if (!updated) return "Could not update alert platform. Try again.";
    return alertPlatform === null
      ? "Alert platform cleared — you will receive alerts on all enabled channels."
      : `You will now receive donor alerts on ${alertPlatform.toLowerCase()}.`;
  }

  return "I do not know that command yet. Try `/help`.";
}

/** The command list used by `scripts/register-discord-commands.mjs`. */
export const DISCORD_COMMANDS = [
  { name: "help", description: "Show what the RagatLive bot can do" },
  {
    name: "need",
    description: "Post a blood request",
    options: [
      {
        name: "message",
        description: "O+ 2 units Hospital City urgent 98XXXXXXXX",
        type: 3,
        required: true,
      },
    ],
  },
  { name: "status", description: "Check your live request" },
  { name: "done", description: "Close your active request" },
  {
    name: "donor",
    description: "Register as a blood donor",
    options: [
      { name: "phone", description: "Nepali mobile number", type: 3, required: true },
      { name: "blood_group", description: "A+, O-, AB+, ...", type: 3, required: true },
      { name: "district", description: "Your district", type: 3, required: true },
      { name: "city", description: "Your city", type: 3, required: false },
      { name: "name", description: "Name to show", type: 3, required: false },
      { name: "public", description: "Show me in the donor directory", type: 5, required: false },
    ],
  },
  {
    name: "link",
    description: "Link this Discord account to an existing donor",
    options: [
      {
        name: "donor_id",
        description: "Your donor ID, for example RL-7K2M9Q",
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: "available",
    description: "Resume donor matching",
  },
  {
    name: "pause",
    description: "Pause donor matching",
  },
  {
    name: "donated",
    description: "Record a donation and start the cooldown",
  },
  {
    name: "public",
    description: "Show or hide your public donor profile",
    options: [
      {
        name: "state",
        description: "on or off",
        type: 3,
        required: true,
        choices: [
          { name: "on", value: "on" },
          { name: "off", value: "off" },
        ],
      },
    ],
  },
  {
    name: "platform",
    description: "Set the channel for donor alerts",
    options: [
      {
        name: "platform",
        description: "whatsapp, telegram, discord, or all",
        type: 3,
        required: true,
        choices: [
          { name: "whatsapp", value: "whatsapp" },
          { name: "telegram", value: "telegram" },
          { name: "discord", value: "discord" },
          { name: "all", value: "all" },
        ],
      },
    ],
  },
];
