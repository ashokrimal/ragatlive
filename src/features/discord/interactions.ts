import { getActiveCountryPack } from "@/data/countries";
import {
  getDonorByDiscordId,
  getDonorByPhone,
  markDonorDonatedById,
  registerDonor,
  setDonorAvailabilityById,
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
import { recordCommand } from "@/server/metrics";

const COUNTRY = getActiveCountryPack();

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
  /** Present when the command runs in a server; absent in a direct message. */
  guild_id?: string;
  /** Discord sends the user's locale, e.g. "ne" or "en-US". */
  locale?: string;
  guild_locale?: string;
}

/**
 * Discord includes `guild_id` for every server interaction and omits it in a
 * direct message. Server replies are made ephemeral so phone numbers, request
 * codes and account details are never posted to the whole server.
 */
export function isDiscordGuildInteraction(
  interaction: DiscordInteraction,
): boolean {
  return typeof interaction.guild_id === "string" && interaction.guild_id.trim().length > 0;
}

const HELP_EN = [
  "**RagatLive** — blood requests on Discord.",
  "",
  "• `/need message:` post a request, e.g. `O+ 2 units Lumbini Hospital Butwal urgent 98XXXXXXXX`",
  "• `/status` — your live request",
  "• `/done` — close your active request",
  "• `/donor` — register as a donor (phone, blood group, district)",
  "• `/link donor_id:` — connect this Discord account to an existing donor (a phone code confirms it)",
  "• `/available` / `/pause` — toggle matching (linked donors only)",
  "• `/schedule value:` - weekly schedule, e.g. `Mon-Fri 09:00-17:00`; `CLEAR`, `SHOW`, or blank",
  "• `/donated` — start the 90-day cooldown and add a certificate donation",
  "• `/public state:` — show or hide your name in the donor directory",
  "• `/platform platform:` — choose the channel for donor alerts",
  "• `/board district:` — see live blood requests on the website",
  "• `/support` — sponsor RagatLive (eSewa, Khalti, connectIPS, bank)",
  "• `/contributors` — the people who built RagatLive",
  "• `/contribute` — how to help without money",
  "• `/site` — RagatLive website links",
  "• `/help` — show this list",
].join("\n");

const HELP_NE = [
  "**RagatLive** — Discord मा रगत अनुरोध।",
  "",
  "• `/need message:` अनुरोध पोस्ट गर्नुहोस्, जस्तै `O+ 2 units Lumbini Hospital Butwal urgent 98XXXXXXXX`",
  "• `/status` — तपाईंको लाइभ अनुरोध",
  "• `/done` — आफ्नो अनुरोध बन्द गर्न",
  "• `/donor` — रक्तदाताको रूपमा दर्ता हुन (फोन, रक्त समूह, जिल्ला)",
  "• `/link donor_id:` — यो Discord खातालाई पहिल्यै भएको रक्तदातासँग जोड्न (फोन कोडले पुष्टि गर्छ)",
  "• `/available` / `/pause` — मिलान खोल्न/बन्द गर्न (जोडिएका रक्तदाताका लागि)",
  "• `/schedule value:` - साप्ताहिक समय, जस्तै `Mon-Fri 09:00-17:00`; `CLEAR`, `SHOW`, वा खाली",
  "• `/donated` — ९० दिनको कुलडाउन सुरु गर्न र प्रमाणपत्र थप्न",
  "• `/public state:` — सार्वजनिक रक्तदाता सूचीमा देखिन/नदेखिन",
  "• `/platform platform:` — अलर्ट पाउने च्यानल छान्न",
  "• `/board district:` — वेबसाइटमा लाइभ रगत अनुरोध हेर्न",
  "• `/support` — RagatLive लाई सहयोग (eSewa, Khalti, connectIPS, बैंक)",
  "• `/contributors` — RagatLive बनाउने मान्छेहरू",
  "• `/contribute` — पैसा बिना कसरी सहयोग गर्ने",
  "• `/site` — RagatLive वेबसाइट लिंकहरू",
  "• `/help` — यो सूची देखाउन",
].join("\n");

/** Use the Discord locale only; English stays the default. */
export function isNepaliDiscordInteraction(
  interaction: DiscordInteraction,
): boolean {
  const locale = (interaction.locale ?? interaction.guild_locale ?? "").toLowerCase();
  return locale === "ne" || locale.startsWith("ne-");
}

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
  if (name) recordCommand("DISCORD", name);
  const ne = isNepaliDiscordInteraction(interaction);
  const say = (en: string, nepali: string) => (ne ? nepali : en);

  if (!userId) {
    return say(
      "I could not identify your Discord account.",
      "तपाईंको Discord खाता पहिचान गर्न सकिनँ।",
    );
  }

  if (name === "help" || name === "") return ne ? HELP_NE : HELP_EN;

  if (name === "need") {
    const message = args.message ?? "";
    if (!message) {
      return say(
        "Add a message, for example: `O+ 2 units Bir Hospital Kathmandu 98XXXXXXXX`.",
        "सन्देश थप्नुहोस्, जस्तै: `O+ 2 units Bir Hospital Kathmandu 98XXXXXXXX`।",
      );
    }
    const result = await handleIncomingMessage(
      discordSenderId(userId),
      message,
      origin,
      undefined,
      "DISCORD",
    );
    return truncate(result.replies.join("\n\n"));
  }

  if (name === "schedule") {
    const value = (args.value ?? "").trim();
    const result = await handleIncomingMessage(
      discordSenderId(userId),
      value ? `SCHEDULE ${value}` : "SCHEDULE SHOW",
      origin,
      null,
      "WHATSAPP",
      ne ? "ne" : "en",
    );
    return truncate(result.replies.join("\n\n"));
  }

  if (name === "status" || name === "done") {
    const result = await handleIncomingMessage(
      discordSenderId(userId),
      name,
      origin,
      undefined,
      "DISCORD",
    );
    return truncate(result.replies.join("\n\n"));
  }

  if (
    name === "contributors" ||
    name === "contribute" ||
    name === "support" ||
    name === "site" ||
    name === "board"
  ) {
    const message =
      name === "board" && args.district ? `board ${args.district}` : name;
    const result = await handleIncomingMessage(
      discordSenderId(userId),
      message,
      origin,
      undefined,
      "DISCORD",
      ne ? "ne" : "en",
    );
    return truncate(result.replies.join("\n\n"));
  }

  if (name === "link") {
    const code = (args.donor_id ?? "").trim().toUpperCase();
    if (!code) {
      return say(
        "Enter your donor ID, for example `RL-7K2M9Q`.",
        "आफ्नो रक्तदाता ID लेख्नुहोस्, जस्तै `RL-7K2M9Q`।",
      );
    }
    const otp = (args.code ?? "").trim();
    const result = await handleIncomingMessage(
      discordSenderId(userId),
      otp ? `LINK ${code} ${otp}` : `LINK ${code}`,
      origin,
      undefined,
      "DISCORD",
    );
    // The shared linker records the verification after the phone code succeeds.
    return truncate(result.replies.join("\n\n"));
  }

  if (name === "donor") {
    const phone = normalizePhone(args.phone ?? "");
    const bloodGroup = (args.blood_group ?? "").toUpperCase();
    const district = args.district ?? "";
    const city = args.city || district;
    const donorName = args.name || user?.username || "Volunteer donor";

    if (!phone) {
      return say(
        `Enter a valid ${COUNTRY.demonym} mobile number, for example \`${COUNTRY.phone.example}\`.`,
        `मान्य नेपाली मोबाइल नम्बर लेख्नुहोस्, जस्तै \`${COUNTRY.phone.example}\`।`,
      );
    }
    if (!isBloodGroup(bloodGroup)) {
      return say(
        "Choose a valid blood group (A+, O-, AB+, ...).",
        "मान्य रक्त समूह छान्नुहोस् (A+, O-, AB+, ...)।",
      );
    }
    if (!district) {
      return say(
        "Add your district, for example `Kathmandu`.",
        "आफ्नो जिल्ला थप्नुहोस्, जस्तै `Kathmandu`।",
      );
    }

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
      ne
        ? [
            `धन्यवाद, ${donor.name}। तपाईं ${donor.city}, ${donor.district} मा **${donor.bloodGroup}** रक्तदाताको रूपमा दर्ता हुनुभयो।`,
            `तपाईंको रक्तदाता ID **${donor.donorCode ?? "तोकिएको छैन"}** हो। Telegram वा अर्को Discord खाता जोड्न \`/link\` प्रयोग गर्नुहोस्।`,
            "तपाईंको फोन नम्बर निजी रहन्छ र साइटमा कहिल्यै देखिँदैन।",
            donor.publicListed
              ? `तपाईं सार्वजनिक रक्तदाता सूचीमा हुनुहुन्छ: ${origin}/donors`
              : `सार्वजनिक प्रोफाइल र प्रमाणपत्र चाहनुहुन्छ? \`/public state: on\` प्रयोग गर्नुहोस्, वा ${origin}/donor मा दर्ता गर्नुहोस्।`,
          ].join("\n\n")
        : [
            `Thank you, ${donor.name}. You are registered as an **${donor.bloodGroup}** donor in ${donor.city}, ${donor.district}.`,
            `Your donor ID is **${donor.donorCode ?? "not assigned"}**. Save it to link Telegram or another Discord account with \`/link\`.`,
            "Your phone number stays private and is never shown on the site.",
            donor.publicListed
              ? `You are in the public donor directory: ${origin}/donors`
              : `Want a public profile and certificate? Use \`/public state: on\`, or register at ${origin}/donor`,
          ].join("\n\n"),
    );
  }

  if (name === "available" || name === "pause" || name === "stop" || name === "donated" || name === "public") {
    const linked = await getDonorByDiscordId(userId);
    const donor = linked;
    if (!donor) {
      return say(
        "This Discord account is not linked to a donor yet. Register with `/donor`, or connect an existing donor with `/link donor_id:`. Your phone number is never needed in a public channel.",
        "यो Discord खाता अझै रक्तदातासँग जोडिएको छैन। `/donor` ले दर्ता गर्नुहोस्, वा `/link donor_id:` ले पहिल्यैको रक्तदाता जोड्नुहोस्। सार्वजनिक च्यानलमा तपाईंको फोन नम्बर आवश्यक पर्दैन।",
      );
    }

    if (name === "available") {
      await setDonorAvailabilityById(donor.id, true);
      await updateDonorAlertPreferencesById(donor.id, { alertsPaused: false });
      return say(
        "You are available for matching again. Thank you.",
        "तपाईं फेरि मिलानका लागि उपलब्ध हुनुहुन्छ। धन्यवाद।",
      );
    }
    if (name === "pause" || name === "stop") {
      await setDonorAvailabilityById(donor.id, false);
      await updateDonorAlertPreferencesById(donor.id, { alertsPaused: true });
      return say(
        "Matching paused. Use `/available` when you are ready to donate.",
        "मिलान रोकियो। रक्तदान गर्न तयार हुँदा `/available` प्रयोग गर्नुहोस्।",
      );
    }
    if (name === "donated") {
      const updated = await markDonorDonatedById(donor.id);
      return say(
        `Recorded. Your 90-day cooldown starts now. Certificates: ${origin}/donors/${updated?.id ?? donor.id}`,
        `दर्ता भयो। तपाईंको ९० दिनको कुलडाउन अहिले सुरु हुन्छ। प्रमाणपत्र: ${origin}/donors/${updated?.id ?? donor.id}`,
      );
    }

    const on = args.state === "on" || args.state === "true";
    const updated = await setDonorVisibilityById(donor.id, on);
    return on
      ? say(
          `You are now in the public donor directory: ${origin}/donors/${updated?.id ?? donor.id}. Your phone stays private.`,
          `तपाईं अब सार्वजनिक रक्तदाता सूचीमा हुनुहुन्छ: ${origin}/donors/${updated?.id ?? donor.id}। फोन निजी रहन्छ।`,
        )
      : say(
          "You are hidden from the donor directory. Alerts are unchanged.",
          "तपाईं रक्तदाता सूचीबाट लुकाइनुभयो। अलर्टहरू परिवर्तन भएनन्।",
        );
  }

  if (name === "platform") {
    const linked = await getDonorByDiscordId(userId);
    const donor = linked;
    if (!donor) {
      return say(
        "This Discord account is not linked to a donor yet. Register with `/donor`, or connect an existing donor with `/link donor_id:`. Your phone number is never needed in a public channel.",
        "यो Discord खाता अझै रक्तदातासँग जोडिएको छैन। `/donor` ले दर्ता गर्नुहोस्, वा `/link donor_id:` ले पहिल्यैको रक्तदाता जोड्नुहोस्। सार्वजनिक च्यानलमा तपाईंको फोन नम्बर आवश्यक पर्दैन।",
      );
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
      return say(
        "Choose a platform: whatsapp, telegram, discord, or all.",
        "प्लेटफर्म छान्नुहोस्: whatsapp, telegram, discord, वा all।",
      );
    }

    const updated = await updateDonorAlertPreferencesById(donor.id, { alertPlatform });
    if (!updated) {
      return say(
        "Could not update alert platform. Try again.",
        "अलर्ट प्लेटफर्म अद्यावधिक गर्न सकिएन। फेरि प्रयास गर्नुहोस्।",
      );
    }
    return alertPlatform === null
      ? say(
          "Alert platform cleared — you will receive alerts on all enabled channels.",
          "अलर्ट प्लेटफर्म हटाइयो — सबै सक्षम च्यानलमा अलर्ट पाउनुहुनेछ।",
        )
      : say(
          `You will now receive donor alerts on ${alertPlatform.toLowerCase()}.`,
          `तपाईं अब ${alertPlatform.toLowerCase()} मा रक्तदाता अलर्ट पाउनुहुनेछ।`,
        );
  }

  return say(
    "I do not know that command yet. Try `/help`.",
    "यो आदेश अझै थाहा छैन। `/help` प्रयास गर्नुहोस्।",
  );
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
      { name: "phone", description: `${COUNTRY.demonym} mobile number`, type: 3, required: true },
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
      {
        name: "code",
        description: "The 6-digit code sent to your phone",
        type: 3,
        required: false,
      },
    ],
  },
  {
    name: "schedule",
    description: "Set your weekly availability schedule",
    options: [
      {
        name: "value",
        description: "Mon-Fri 09:00-17:00, CLEAR, SHOW, ...",
        type: 3,
        required: false,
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
    name: "stop",
    description: "Stop all donor alerts",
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
  {
    name: "board",
    description: "See live blood requests from the website",
    options: [
      {
        name: "district",
        description: "Filter by district, for example Kathmandu",
        type: 3,
        required: false,
      },
    ],
  },
  { name: "support", description: "Sponsor RagatLive" },
  { name: "contributors", description: "See the people who built RagatLive" },
  { name: "contribute", description: "How to help without money" },
  { name: "site", description: "RagatLive website links" },
];
