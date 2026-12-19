import {
  draftMissing,
  mergeDraft,
  parseDonorDraft,
  parseMessage,
  type RequestDraft,
} from "@/features/whatsapp/parser";
import {
  createBloodRequest,
  type CreateRequestChannel,
} from "@/features/requests/service";
import {
  clearSession,
  closeContactRelaysForRequest,
  createContactRelay,
  getActiveRequestForWaId,
  getDonorAlertByMessageId,
  getContactRelayByCode,
  recordRelayMessage,
  countRelayMessages,
  closeContactRelay,
  closeStaleRelays,
  recordAbuseReport,
  RELAY_MESSAGE_CAP,
  getDonorByCode,
  getDonorByPhone,
  getDonorByTelegramId,
  getDonorByDiscordId,
  issuePhoneOtp,
  markDonorDonatedById,
  markDonorPhoneVerified,
  setDonorAvailabilityById,
  setDonorVisibilityById,
  getLatestActiveAlertForDonor,
  getLatestPendingConfirmationAlertForDonor,
  markDonorAlertPendingConfirmation,
  getRequestByCode,
  getRequestById,
  getSession,
  logMessage,
  createNoShowDispute,
  markDonorDonated,
  recordDonorResponse,
  recordPredictiveResponse,
  registerDonor,
  saveSession,
  setDonorAvailability,
  setDonorDiscordId,
  setDonorTelegramIdByCode,
  setDonorVisibility,
  updateDonorAlertPreferences,
  updateDonorAlertPreferencesById,
  setRequestStatus,
  verifyPhoneOtp,
} from "@/server/db";
import { sendWhatsAppText } from "./client";
import { isEligibleDonor, toEligibilityDonor } from "@/shared/donor-eligibility";
import { donorReliabilityTier } from "@/shared/donor-reputation";
import { sendTelegramMessage } from "@/features/telegram/client";
import { sendDiscordMessage } from "@/features/discord/alerts";
import { donorOfferedText, telegramChatId } from "@/features/telegram/alerts";
import {
  formatSchedule,
  parseScheduleText,
  type AvailabilitySchedule,
} from "@/shared/availability";
import type { Lang } from "@/shared/i18n";
import { buildShareMessage } from "@/shared/share";
import type { BloodGroup } from "@/shared/types";
import { maskPhone, normalizePhone } from "@/shared/utils";
import { dictionaries } from "@/shared/i18n";
import { LIMITS, rateLimit } from "@/server/rate-limit";
import { recordVerificationComplete } from "@/server/metrics";
import { sendSms } from "@/server/sms";
import { answerSiteCommand } from "@/features/site-commands";

export interface WhatsAppButton {
  id: string;
  title: string;
}

export interface BotResult {
  replies: string[];
  /** One reply (by index) may be sent as interactive buttons instead of text. */
  buttons?: { replyIndex: number; buttons: WhatsAppButton[] };
  code?: string;
}

const HELP = [
  "🩸 *RagatLive* — blood requests, live on the web.",
  "",
  "Try one of these:",
  "• _O+ ragat chahiyo Lumbini Hospital Butwal urgent 98XXXXXXXX_",
  "• _Register donor A+ Kathmandu_",
  "• _PAUSE_ / _AVAILABLE_ — toggle donor matching",
  "• _SCHEDULE Mon-Fri 09:00-17:00_ - set weekly hours; _SCHEDULE CLEAR_ matches any time",
  "• _DONATED_ — start your 90-day cooldown",
  "• _PUBLIC ON_ / _PUBLIC OFF_ — appear in the donor directory",
  "• _LINK RL-XXXXXX_ — connect this chat to your donor account (a phone code confirms it)",
  "• _DONE_ — to close your active request",
  "• _STATUS_ — to check your live request",
  "• _BOARD_ or _BOARD Kathmandu_ — see live requests on the website",
  "• _SUPPORT_ — sponsor the project (eSewa, Khalti, connectIPS, bank)",
  "• _CONTRIBUTORS_ — the people who built RagatLive",
  "• _CONTRIBUTE_ — how to help without money",
].join("\n");

const HELP_NE = [
  "🩸 *RagatLive* — रगत अनुरोध, लाइभ वेबमा।",
  "",
  "यी मध्ये एउटा प्रयास गर्नुहोस्:",
  "• _O+ ragat chahiyo Lumbini Hospital Butwal urgent 98XXXXXXXX_",
  "• _Register donor A+ Kathmandu_",
  "• _PAUSE_ / _AVAILABLE_ — मिलान बन्द/खोल्न",
  "• _SCHEDULE Mon-Fri 09:00-17:00_ - साप्ताहिक समय; _SCHEDULE CLEAR_ जुनसुकै समय",
  "• _DONATED_ — ९० दिन कुलडाउन सुरु",
  "• _PUBLIC ON_ / _PUBLIC OFF_ — सार्वजनिक सूचीमा देखिन/नदेखिन",
  "• _LINK RL-XXXXXX_ — यो च्याटलाई आफ्नो रक्तदाता खातासँग जोड्न (फोन कोड चाहिन्छ)",
  "• _DONE_ — आफ्नो अनुरोध बन्द गर्न",
  "• _STATUS_ — लाइभ अनुरोध हेर्न",
  "• _BOARD_ वा _BOARD Kathmandu_ — वेबसाइटमा लाइभ अनुरोध हेर्न",
  "• _SUPPORT_ — परियोजनामा सहयोग (eSewa, Khalti, connectIPS, बैंक)",
  "• _CONTRIBUTORS_ — RagatLive बनाउने मान्छेहरू",
  "• _CONTRIBUTE_ — पैसा बिना कसरी सहयोग गर्ने",
].join("\n");

function link(origin: string, code: string) {
  return `${origin}/r/${code}`;
}

async function getDonorForWaId(waId: string) {
  if (waId.startsWith("tg:")) return getDonorByTelegramId(waId.slice(3));
  if (waId.startsWith("dc:")) return getDonorByDiscordId(waId.slice(3));
  return getDonorByPhone(waId);
}

export async function handleIncomingMessage(
  waIdRaw: string,
  textRaw: string,
  origin = "",
  contextMessageId?: string | null,
  channel: CreateRequestChannel | "TELEGRAM" | "DISCORD" = "WHATSAPP",
  // Callers that know the reader's language (Discord locale, web UI language)
  // pass it here; command tokens like "SCHEDULE SHOW" carry no script to
  // detect from, so text-only detection would always answer in English.
  preferredLang?: Lang,
): Promise<BotResult> {
  // Phone-based senders normalise to E.164; other channels (Telegram) pass a
  // namespaced id such as "tg:123", which must stay intact.
  const waId = normalizePhone(waIdRaw) ?? waIdRaw.trim();
  const text = textRaw.trim();
  const isNe = preferredLang ? preferredLang === "ne" : /[\u0900-\u097F]/.test(text);
  const HELP_TEXT = isNe ? HELP_NE : HELP;
  if (!text)
    return {
      replies: [
        isNe
          ? "मद्दत गर्न मलाई सन्देश पठाउनुहोस्।"
          : "Please send a message so I can help.",
      ],
    };

  await logMessage(waId, "IN", text);
  const parsed = parseMessage(text);
  const session = await getSession(waId);

  // Website questions (live board, supporters, contributors, links). Handled
  // before the request and donor intents so a word like SUPPORT or BOARD is
  // never read as a blood request.
  const siteReply = await answerSiteCommand(text, isNe, origin);
  if (siteReply) {
    await logMessage(waId, "OUT", "site-info");
    return { replies: siteReply };
  }

  // Link a bot account to an existing donor by the short donor ID. The sender
  // must also prove the donor's phone with a one-time code, so knowing an ID
  // alone cannot take over an account.
  const linkMatch = text.match(
    /^link\s+([A-Za-z0-9-]{4,20})(?:\s+(\d{6}))?$/i,
  );
  if (linkMatch) {
    const code = linkMatch[1].toUpperCase();
    const otp = linkMatch[2] ?? null;
    const channel = waId.startsWith("tg:")
      ? "telegram"
      : waId.startsWith("dc:")
        ? "discord"
        : null;
    if (!channel) {
      return {
        replies: [
          "Open the RagatLive Telegram or Discord bot and send LINK with your donor ID there.",
          "WhatsApp bot alerts are not active on this deployment.",
        ],
      };
    }

    const limited = await rateLimit(
      `link:${waId}`,
      LIMITS.linkAttemptPerSender,
    );
    if (!limited.allowed) {
      return {
        replies: [
          `Too many link attempts. Wait ${limited.retryAfterSeconds}s and try again.`,
        ],
      };
    }

    const donor = await getDonorByCode(code);
    if (!donor) {
      return {
        replies: [
          "No donor found with that ID.",
          "Check the ID from your registration, then send LINK and the ID again.",
        ],
      };
    }

    if (!otp) {
      const issued = await issuePhoneOtp(donor.phone);
      const sent = await sendSms(
        donor.phone,
        `Your RagatLive link code is ${issued.code}. It expires in 5 minutes.`,
      );
      if (!sent.ok) {
        return {
          replies: [
            "Phone confirmation is required before linking an account.",
            "We could not send a code to the phone on this donor account. Verify the phone on the website, then try again.",
          ],
        };
      }
      return {
        replies: [
          `We sent a 6-digit code to the phone ending ${donor.phone.slice(-3)}.`,
          `Reply with: LINK ${code} 123456`,
          "The code expires in 5 minutes.",
        ],
      };
    }

    const verified = await verifyPhoneOtp(donor.phone, otp);
    if (!verified.ok) {
      const reason =
        verified.reason === "expired"
          ? "That code expired. Send LINK with your donor ID again."
          : verified.reason === "too-many-attempts"
            ? "Too many wrong codes. Try again later."
            : verified.reason === "no-code"
              ? "No code is waiting. Send LINK with your donor ID again."
              : "That code is not correct. Check it and try again.";
      return { replies: [reason] };
    }

    await markDonorPhoneVerified(donor.phone);
    const linked =
      channel === "telegram"
        ? await setDonorTelegramIdByCode(code, waId.slice(3))
        : await setDonorDiscordId(code, waId.slice(3));
    if (!linked) {
      return { replies: ["Could not link this chat. Try again."] };
    }

    // The phone code has been confirmed and the account linked: this is a
    // completed verification on that channel (the Discord `/link` flow
    // reaches this same confirmation, so it is counted here too).
    recordVerificationComplete(
      channel === "telegram"
        ? "TELEGRAM"
        : channel === "discord"
          ? "DISCORD"
          : "WHATSAPP",
    );
    await logMessage(waId, "OUT", "donor-linked");
    return {
      replies: [
        `✅ Linked to donor ${linked.donorCode ?? code} (${linked.bloodGroup}, ${linked.district}).`,
        "You can now use PAUSE, AVAILABLE, DONATED, PUBLIC ON/OFF, DISTRICTS, GROUPS, and PLATFORM from this chat.",
      ],
    };
  }

  // Weekly availability schedule for donors.
  const scheduleMatch = text.match(/^schedule(?:\s+([\s\S]*))?$/i);
  if (scheduleMatch) {
    const scheduleUsage = isNe
      ? [
          "ढाँचा: *SCHEDULE Mon-Fri 09:00-17:00*",
          "वा *SCHEDULE Mon 09:00-12:00, Wed 10:00-14:00*।",
          "दिन: Sun, Mon, Tue, Wed, Thu, Fri, Sat; समय: 24-hour HH:MM।",
          "*SCHEDULE CLEAR* - समय सीमा हटाउनुहोस् (जुनसुकै समय मिलान)।",
          "*SCHEDULE SHOW* - हालको समय तालिका।",
        ].join("\n")
      : [
          "Send *SCHEDULE Mon-Fri 09:00-17:00*",
          "or *SCHEDULE Mon 09:00-12:00, Wed 10:00-14:00*.",
          "Days: Sun, Mon, Tue, Wed, Thu, Fri, Sat; times are 24-hour HH:MM.",
          "*SCHEDULE CLEAR* removes the schedule (matching any time).",
          "*SCHEDULE SHOW* shows your current schedule.",
        ].join("\n");

    const linked = await getDonorForWaId(waId);
    if (!linked) {
      return {
        replies: isNe
          ? ["यो नम्बरमा रक्तदाता भेटिएन।", "पहिले दर्ता गर्नुहोस्: _Register donor A+ Butwal_"]
          : ["No donor found for this number.", "Register first: _Register donor A+ Butwal_"],
      };
    }

    const args = (scheduleMatch[1] ?? "").trim();
    const lowerArgs = args.toLowerCase();

    if (lowerArgs === "" || lowerArgs === "show" || lowerArgs === "list") {
      const current = formatSchedule(
        linked.availabilitySchedule ?? [],
        isNe ? "ne" : "en",
      );
      return {
        replies: [
          isNe ? `हालको समय तालिका: ${current}` : `Current schedule: ${current}`,
          scheduleUsage,
        ],
      };
    }

    let schedule: AvailabilitySchedule;
    if (["clear", "none", "off", "reset", "any", "always", "all"].includes(lowerArgs)) {
      schedule = [];
    } else {
      const parsed = parseScheduleText(args);
      if (parsed === null) {
        return {
          replies: [
            isNe
              ? "समय तालिका पढ्न सकिएन।"
              : "Could not read that schedule.",
            scheduleUsage,
          ],
        };
      }
      schedule = parsed;
    }

    const updated = await updateDonorAlertPreferencesById(linked.id, {
      availabilitySchedule: schedule,
    });
    const saved = updated?.availabilitySchedule ?? schedule;
    await logMessage(waId, "OUT", schedule.length === 0 ? "schedule-cleared" : "schedule-set");
    return {
      replies: [
        schedule.length === 0
          ? isNe
            ? "समय सीमा हटाइयो। जुनसुकै समय मिलान। रोक्न *PAUSE* पठाउनुहोस्।"
            : "Schedule cleared. Matching any time. Reply *PAUSE* to stop alerts."
          : isNe
            ? `समय तालिका सुरक्षित: ${formatSchedule(saved, "ne")}`
            : `Schedule saved: ${formatSchedule(saved, "en")}`,
      ],
    };
  }

  // Donor availability management (keeps the matching pool fresh).
  if (/^(pause|unavailable|not available|stop(?:\s+all)?|stop alerts?|resume|available|ready)$/i.test(text)) {
    const available = /^(resume|available|ready)$/i.test(text);
    const linked = await getDonorForWaId(waId);
    const donor = linked
      ? await setDonorAvailabilityById(linked.id, available)
      : await setDonorAvailability(waId, available);
    if (donor) {
      if (linked) {
        await updateDonorAlertPreferencesById(linked.id, {
          alertsPaused: !available,
        });
      } else {
        await updateDonorAlertPreferences(waId, { alertsPaused: !available });
      }
    }
    if (!donor) {
      return {
        replies: isNe
          ? ["यो नम्बरमा रक्तदाता भेटिएन।", "पहिले दर्ता गर्नुहोस्: _Register donor A+ Butwal_"]
          : ["No donor found for this number.", "Register first: _Register donor A+ Butwal_"],
      };
    }
    await logMessage(waId, "OUT", available ? "available" : "paused");
    return {
      replies: [
        available
          ? `✅ You're available for matching again (${donor.bloodGroup}, ${donor.district}).`
          : `⏸ Matching paused. Reply *AVAILABLE* when you're ready to donate.`,
        ...(donor.publicListed
          ? []
          : [
              `Your profile is private. Reply *PUBLIC ON* to appear in the donor directory: ${origin}/donors`,
            ]),
      ],
    };
  }

  // Public directory opt-in. The phone number never enters the listing.
  const publicMatch = text.match(
    /^public(?:\s+list(?:ing)?)?\s*[:=]?\s*(on|off|yes|no|show|hide)$/i,
  );
  if (publicMatch) {
    const on = /^(on|yes|show)$/i.test(publicMatch[1]);
    const linked = await getDonorForWaId(waId);
    const donor = linked
      ? await setDonorVisibilityById(linked.id, on)
      : await setDonorVisibility(waId, on);
    if (!donor) {
      return {
        replies: [
          "No donor found for this number.",
          "Register first: _Register donor A+ Butwal_",
        ],
      };
    }
    return {
      replies: [
        on
          ? `✅ You are now in the public donor directory: ${origin}/donors. Your phone number and email stay private.`
          : "✅ You are hidden from the donor directory. Your alerts are unchanged.",
      ],
    };
  }

  const districtPrefMatch = text.match(/^districts?\s*[:=]?\s*(.*)$/i);
  if (districtPrefMatch) {
    const donor = await getDonorForWaId(waId);
    if (!donor) {
      return { replies: ["No donor found for this number. Register first: _Register donor A+ Butwal_"] };
    }
    const raw = districtPrefMatch[1].trim();
    const prefs = raw.toLowerCase() === "all" || raw === ""
      ? []
      : raw.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
    const updated = await updateDonorAlertPreferencesById(donor.id, { alertDistricts: prefs });
    if (!updated) {
      return { replies: ["Could not update preferences. Try again."] };
    }
    await logMessage(waId, "OUT", "district-prefs");
    return {
      replies: [
        prefs.length === 0
          ? "✅ District preferences cleared — you'll be alerted in your home district only."
          : `✅ You'll now receive alerts for: ${prefs.join(", ")}.`,
      ],
    };
  }

  const groupPrefMatch = text.match(/^groups?\s*[:=]?\s*(.*)$/i);
  if (groupPrefMatch) {
    const donor = await getDonorForWaId(waId);
    if (!donor) {
      return { replies: ["No donor found for this number. Register first: _Register donor A+ Butwal_"] };
    }
    const raw = groupPrefMatch[1].trim();
    const prefs = raw.toLowerCase() === "all" || raw === ""
      ? []
      : raw.split(/[,;]/).map((s) => s.trim().toUpperCase()).filter(Boolean);
    const updated = await updateDonorAlertPreferencesById(donor.id, { alertBloodGroups: prefs });
    if (!updated) {
      return { replies: ["Could not update preferences. Try again."] };
    }
    await logMessage(waId, "OUT", "group-prefs");
    return {
      replies: [
        prefs.length === 0
          ? "✅ Blood-group preferences cleared — all compatible groups."
          : `✅ You'll now receive alerts for groups: ${prefs.join(", ")}.`,
      ],
    };
  }

  const platformMatch = text.match(
    /^(?:(?:alert|alerts)(?:\s+(?:platform|channel))?|platform|channel)\s*[:=]?\s*(whatsapp|telegram|discord|all|any|none)$/i,
  );
  if (platformMatch) {
    const donor = await getDonorForWaId(waId);
    if (!donor) {
      return {
        replies: [
          "No donor found for this account.",
          "Register first: _Register donor A+ Butwal_",
        ],
      };
    }
    const raw = platformMatch[1].toLowerCase();
    const alertPlatform =
      raw === "whatsapp"
        ? "WHATSAPP"
        : raw === "telegram"
          ? "TELEGRAM"
          : raw === "discord"
            ? "DISCORD"
            : null;
    const updated = await updateDonorAlertPreferencesById(donor.id, { alertPlatform });
    if (!updated) {
      return { replies: ["Could not update alert platform. Try again."] };
    }
    await logMessage(waId, "OUT", "alert-platform");
    return {
      replies: [
        alertPlatform === null
          ? "✅ Alert platform cleared — you'll receive alerts on all enabled channels."
          : `✅ You'll now receive donor alerts on ${alertPlatform.toLowerCase()}.`,
      ],
    };
  }

  if (/^(donated|i donated|donation done|donated recently)$/i.test(text)) {
    const linked = await getDonorForWaId(waId);
    const donor = linked
      ? await markDonorDonatedById(linked.id)
      : await markDonorDonated(waId);
    if (!donor) {
      return {
        replies: isNe
          ? ["यो नम्बरमा रक्तदाता भेटिएन।", "पहिले दर्ता गर्नुहोस्: _Register donor A+ Butwal_"]
          : ["No donor found for this number.", "Register first: _Register donor A+ Butwal_"],
      };
    }
    await logMessage(waId, "OUT", "donated");
    return {
      replies: [
        `🩸 Recorded. You're on a 90-day cooldown; matching resumes automatically.`,
        `${dictionaries[isNe ? "ne" : "en"].donorForm.donationProofMessage} ${origin}/donors/${donor.id}/certificate`,
        `Update your availability any time at ${origin}/donor`,
      ],
    };
  }

  if (/^dispute(?:\s+no[- ]?show)?$/i.test(text)) {
    const rl = await rateLimit(`dispute:${waId}`, LIMITS.relayPerSender);
    if (!rl.allowed) {
      return {
        replies: [
          `Too many dispute requests. Please wait ${rl.retryAfterSeconds}s.`,
        ],
      };
    }
    const linked = await getDonorForWaId(waId);
    if (!linked || (linked.noShowCount ?? 0) < 1) {
      return {
        replies: isNe
          ? ["तपाईंसँग विवाद गर्ने कुनै no-show छैन।"]
          : ["You have no no-show to dispute."],
      };
    }
    await createNoShowDispute(linked.phone ?? waId, null).catch(() => undefined);
    await logMessage(waId, "OUT", "dispute");
    return {
      replies: isNe
        ? ["तपाईंको विवाद पेश गरियो। एडमिनले समीक्षा गर्नेछ।"]
        : ["Your dispute has been submitted. An admin will review it."],
    };
  }

  // Contact relay: forward a message to the other party without exposing numbers.
  const relayMatch = /^relay\s+([A-Za-z0-9]{4,12})(?:\s+([\s\S]+))?$/i.exec(text);
  if (relayMatch) {
    const rl = await rateLimit(`relay:${waId}`, LIMITS.relayPerSender);
    if (!rl.allowed) {
      return {
        replies: [
          `Too many relay messages. Please wait ${rl.retryAfterSeconds}s and try again.`,
        ],
      };
    }
    const code = relayMatch[1];
    const message = (relayMatch[2] ?? "").trim();
    const relay = await getContactRelayByCode(code);
    if (!relay || relay.status !== "OPEN") {
      return {
        replies: [
          "Relay code not found or already closed.",
          "Check the code from your RagatLive message and try again.",
        ],
      };
    }
    const isDonor =
      relay.donorWaId === waId || relay.donorPhone === waId;
    const isRequester = relay.requesterWaId === waId;
    if (!isDonor && !isRequester) {
      return {
        replies: ["You are not part of this relay."],
      };
    }
    const otherWaId = isDonor ? relay.requesterWaId : relay.donorWaId;
    if (!otherWaId) {
      return {
        replies: ["The other party is not reachable on RagatLive."],
      };
    }

    const normalizedMessage = message.trim();
    const lowerMessage = normalizedMessage.toLowerCase();
    if (lowerMessage === "block" || lowerMessage.startsWith("block ")) {
      await closeContactRelay(relay.id);
      await logMessage(waId, "OUT", "relay-blocked");
      return {
        replies: [
          `Relay ${relay.code} is now closed. No more messages will be forwarded.`,
        ],
      };
    }
    if (lowerMessage === "report" || lowerMessage.startsWith("report ")) {
      const reason = normalizedMessage.slice(6).trim() || "relay abuse";
      const request = await getRequestById(relay.requestId);
      await recordAbuseReport({
        requestId: relay.requestId,
        shortCode: request?.shortCode ?? relay.code,
        reason: "relay",
        details: reason.slice(0, 500),
        reporterPhone: /^\+?\d{10,}$/.test(waId) ? waId : null,
        reporterKey: waId,
      });
      await logMessage(waId, "OUT", "relay-reported");
      return {
        replies: [
          `Report received for relay ${relay.code}. A moderator will review it.`,
        ],
      };
    }

    const existingCount = await countRelayMessages(relay.id);
    if (existingCount >= RELAY_MESSAGE_CAP) {
      await closeContactRelay(relay.id);
      return {
        replies: [
          `Relay ${relay.code} has reached its message limit and is now closed.`,
        ],
      };
    }
    await recordRelayMessage({
      relayId: relay.id,
      senderWaId: waId,
      body: normalizedMessage,
    });

    const body = message
      ? `via RagatLive relay ${relay.code}: ${message}`
      : `via RagatLive relay ${relay.code}: Hi, I'd like to coordinate regarding your blood request.`;
    if (/^\+?\d{10,}$/.test(otherWaId)) {
      await sendWhatsAppText(otherWaId, body).catch(() => undefined);
    } else {
      const chatId = telegramChatId(otherWaId);
      if (chatId !== null) {
        await sendTelegramMessage(chatId, body).catch(() => undefined);
      }
    }
    await logMessage(waId, "OUT", "relay-forwarded");
    return {
      replies: [
        `✅ Message sent via RagatLive relay ${relay.code}. Your number stays private.`,
      ],
    };
  }

  // Donor response to an alert ------------------------------------------------
  // A donor who was alerted can reply to offer (or decline) to donate. This is
  // handled before the request-closing flow so a quick "YES" never gets
  // misread as a request action.
  const buttonId = text.toUpperCase();
  const isOffer =
    buttonId === "I_CAN_DONATE" ||
    buttonId === "CAN_DONATE" ||
    buttonId === "DONATE" ||
    buttonId === "YES_DONATE" ||
    buttonId === "YES" ||
    /^(yes|y|can donate|i can donate|i can help|i'm available|i am available|available to donate|म सक्छु|सक्छु)$/i.test(
      text,
    );
  const isDecline =
    buttonId === "NOT_NOW" ||
    buttonId === "NO" ||
    buttonId === "DECLINE" ||
    /^(no|not now|can't|cannot|busy|no thanks|म सक्दिना|सक्दिन)$/i.test(text);
  const isConfirm = /^confirm$/i.test(text.trim());

  if ((isOffer || isConfirm || isDecline) && !session) {
    let target = contextMessageId
      ? await (async () => {
          const found = await getDonorAlertByMessageId(contextMessageId);
          if (!found) return null;
          const info = await getLatestActiveAlertForDonor(waId);
          // Prefer the alert matching the quoted message id.
          if (info && info.requestId === found.requestId) return info;
          // Fall back to fetching by request id.
          const req = await getRequestById(found.requestId);
          if (!req || req.status !== "ACTIVE") return null;
          return {
            requestId: found.requestId,
            phone: found.phone,
            messageId: contextMessageId,
            shortCode: req.shortCode,
            requesterWaId: req.requesterWaId,
            contactPhone: req.contactPhone,
            bloodGroup: req.bloodGroup,
            hospitalName: req.hospitalName,
            city: req.city,
          };
        })()
      : await getLatestActiveAlertForDonor(waId);

    if (isConfirm && !target) {
      target = await getLatestPendingConfirmationAlertForDonor(waId);
    }

    if (!target) {
      // A YES/NO reply to a predictive forecast heads-up has no single
      // request to attach to. Record it against the donor's latest
      // predictive alert so alert-to-response conversion can be measured.
      const predictiveDonor = await getDonorForWaId(waId);
      if (
        predictiveDonor &&
        (await recordPredictiveResponse(
          predictiveDonor.phone,
          isOffer ? "OFFERED" : "DECLINED",
        ))
      ) {
        const predictiveDict = dictionaries[isNe ? "ne" : "en"].predictiveAlert;
        return {
          replies: [
            isOffer ? predictiveDict.offeredThanks : predictiveDict.declinedThanks,
          ],
        };
      }
      return {
        replies: isNe
          ? [
              "तपाईंलाई सूचित गरिएको हालसालैको अनुरोध भेटिएन।",
              "अलर्ट सन्देशमा जवाफ दिनुहोस्, वा *HELP* पठाउनुहोस्।",
            ]
          : [
              "I couldn't find a recent request you were alerted about.",
              "Reply to the alert message, or send *HELP* to see what I can do.",
            ],
      };
    }

    if (isOffer || isConfirm) {
      const donor = await getDonorForWaId(waId);
      if (donor && !isEligibleDonor(toEligibilityDonor(donor))) {
        const dict = dictionaries[isNe ? "ne" : "en"].donorForm;
        return { replies: [dict.ineligibleOfferNotice] };
      }
      if (
        isOffer &&
        !isConfirm &&
        donor &&
        donorReliabilityTier(donor) === "watch"
      ) {
        const dict = dictionaries[isNe ? "ne" : "en"].donorForm;
        await markDonorAlertPendingConfirmation(
          target.requestId,
          target.phone,
        );
        return { replies: [dict.lowReliabilityConfirmNotice] };
      }
    }

    const response = isOffer || isConfirm ? "OFFERED" : "DECLINED";
    await recordDonorResponse(target.requestId, target.phone, response);

    if (isOffer) {
      const donor = await getDonorForWaId(waId);
      const donorBlood = donor?.bloodGroup ?? "";
      // Mask both sides: create a relay pairing and never hand out raw phone
      // numbers. Coordination happens through RELAY <code>.
      const relay = await createContactRelay({
        requestId: target.requestId,
        donorPhone: waId,
        donorWaId: waId,
        requesterWaId: target.requesterWaId,
      });
      // Notify the requester that a donor offered. Phone-based requesters are
      // reached on WhatsApp; a request posted through @RagatLiveBot stores a
      // "tg:<id>" requester id and is notified in that chat instead.
      if (target.requesterWaId && target.requesterWaId !== waId) {
        const msg = donorOfferedText(
          {
            shortCode: target.shortCode,
            bloodGroup: target.bloodGroup,
            hospitalName: target.hospitalName,
            city: target.city,
          },
          donorBlood,
          relay.code,
        );
        if (/^\+?\d{10,}$/.test(target.requesterWaId)) {
          await sendWhatsAppText(target.requesterWaId, msg).catch(() => undefined);
        } else if (target.requesterWaId.startsWith("dc:")) {
          await sendDiscordMessage(
            target.requesterWaId.slice(3),
            msg,
          ).catch(() => undefined);
        } else {
          const chatId = telegramChatId(target.requesterWaId);
          if (chatId !== null) {
            await sendTelegramMessage(chatId, msg).catch(() => undefined);
          }
        }
      }
      await logMessage(waId, "OUT", "donor-offered");
      return {
        replies: [
          `✅ Thank you! You've offered to donate for ${target.shortCode}.`,
          `Your number stays private. Coordinate via RagatLive relay ${relay.code}: reply RELAY ${relay.code} <message>.`,
          "Please coordinate through the relay. Reply *NOT NOW* if you can no longer donate.",
        ],
      };
    }

    await logMessage(waId, "OUT", "donor-declined");
    return {
      replies: [
        `Noted — we won't count on you for ${target.shortCode}.`,
        "Thank you for letting us know. Stay available for future requests.",
      ],
    };
  }

  // 1. Closing a request -------------------------------------------------------
  if (parsed.intent === "MARK_FULFILLED") {
    const mentioned = text.match(/\bR\d{3,6}\b/i)?.[0];
    const request = mentioned
      ? await getRequestByCode(mentioned)
      : await getActiveRequestForWaId(waId);

    if (!request) {
      return {
        replies: isNe
          ? [
              "यो नम्बरमा सक्रिय अनुरोध भेटिएन।",
              "पोस्ट गर्न *NEED* पठाउनुहोस्, वा *HELP* हेर्नुहोस्।",
            ]
          : [
              "I couldn't find an active request on this number.",
              "Send *NEED* to post one, or *HELP* to see what I can do.",
            ],
      };
    }

    if (request.requesterWaId !== waId && request.contactPhone !== waId) {
      return {
        replies: [
          `Only the family who posted ${request.shortCode} can close it from this number.`,
          `Ask the person who posted it to reply DONE from the chat that posted it, or to open their private close link on the web.`,
        ],
      };
    }

    const isCancel = /cancel|रद्द/i.test(text);
    const updated = await setRequestStatus(
      request.shortCode,
      isCancel ? "CANCELLED" : "FULFILLED",
    );
    await closeContactRelaysForRequest(request.id).catch(() => undefined);
    await clearSession(waId);
    const replies = isCancel
      ? [
          `❌ ${request.shortCode} is now CANCELLED on the website.`,
          `The request is closed and the contact number is hidden.`,
          `Page: ${link(origin, request.shortCode)}`,
        ]
      : [
          `✅ Thank you! ${request.shortCode} is now marked FULFILLED on the website.`,
          `Contact number hidden: ${maskPhone(updated?.contactPhone)}. The request is closed on the site.`,
          `Share the good news: ${link(origin, request.shortCode)}`,
        ];
    await logMessage(waId, "OUT", replies.join("\n"));
    return { replies };
  }

  // 2. New request -------------------------------------------------------------
  if (parsed.intent === "CREATE_REQUEST") {
    const base: RequestDraft =
      session?.currentIntent === "CREATE_REQUEST"
        ? (session.draftPayload as RequestDraft)
        : {};
    const draft = mergeDraft(base, parsed);
    draft.contactPhone ??= normalizePhone(waId);

    const missing = draftMissing(draft);
    if (!draft.hospitalName) missing.push("hospital name");

    if (missing.length > 0) {
      await saveSession(waId, "CREATE_REQUEST", draft as Record<string, unknown>);
      const known = [
        draft.bloodGroup ? `Blood group: ${draft.bloodGroup}` : null,
        draft.district ? `Location: ${draft.city ?? draft.district}, ${draft.district}` : null,
        draft.contactPhone ? `Contact: ${draft.contactPhone}` : null,
      ]
        .filter(Boolean)
        .join("\n");

      return {
        replies: [
          `I have:${known ? `\n${known}` : " nothing yet"}`,
          `Please send: *${missing.join(", ")}*.`,
          "Example: _O+ 2 units Lumbini Provincial Hospital Butwal 98XXXXXXXX_",
        ],
      };
    }

    // One creation path for both channels: the rate limits, the duplicate
    // check, the active-request cap and donor alerts all live in the service.
    const outcome = await createBloodRequest(
      {
        bloodGroup: draft.bloodGroup,
        component: draft.component ?? "WHOLE_BLOOD",
        unitsNeeded: draft.unitsNeeded ?? 1,
        urgency: draft.urgency ?? "URGENT",
        patientName: draft.patientName ?? null,
        hospitalName: draft.hospitalName,
        city: draft.city ?? draft.district,
        district: draft.district,
        contactPhone: draft.contactPhone,
      },
      {
        channel: channel === "WEB" ? "WEB" : "WHATSAPP",
        origin,
        requesterWaId: waId,
      },
    );

    if (!outcome.ok) {
      if (outcome.reason === "invalid") {
        const reply = [
          Object.values(outcome.fieldErrors).join(" "),
          "Example: _O+ 2 units Lumbini Provincial Hospital Butwal 98XXXXXXXX_",
        ].join("\n");
        await logMessage(waId, "OUT", reply);
        return { replies: [reply] };
      }
      if (outcome.reason === "duplicate") {
        await clearSession(waId);
        const reply = `⚠️ *${outcome.duplicate.shortCode}* is already live for ${outcome.duplicate.bloodGroup} in ${outcome.duplicate.district}. Reply *DONE* when blood is arranged, or *CANCEL* to close it — a duplicate request will not be accepted.`;
        await logMessage(waId, "OUT", reply);
        return { replies: [reply] };
      }
      // Rate limited or already at the active cap: keep the draft so a retry
      // after closing an older request needs no re-typing.
      const reply = `${outcome.message}\nReply *DONE* to close an older request first.`;
      await logMessage(waId, "OUT", reply);
      return { replies: [reply] };
    }

    await clearSession(waId);
    const request = outcome.request;
    const alerts = outcome.alerts;
    const replies = [
      `✅ *${request.shortCode} is live* — ${request.bloodGroup} · ${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""}`,
      `${request.hospitalName}, ${request.city} (${request.district})`,
      "",
      `Live page: ${link(origin, request.shortCode)}`,
      "",
      ...(alerts.sent > 0
        ? [
            `📣 ${alerts.sent} matching donor${alerts.sent === 1 ? "" : "s"} in ${request.district} alerted on WhatsApp.`,
            "",
          ]
        : []),
      "Forward this to your groups:",
      buildShareMessage(request, origin),
      "",
      "Reply *DONE* the moment blood is arranged, or *CANCEL* to close it — the page updates instantly and your number is hidden.",
    ];
    await logMessage(waId, "OUT", replies.join("\n"));
    return {
      replies,
      buttons: {
        replyIndex: replies.length - 1,
        buttons: [
          { id: "DONE", title: "Mark Done" },
          { id: "CANCEL", title: "Cancel" },
        ],
      },
      code: request.shortCode,
    };
  }

  // 3. Donor registration ------------------------------------------------------
  if (parsed.intent === "REGISTER_DONOR") {
    const base: RequestDraft =
      session?.currentIntent === "REGISTER_DONOR"
        ? (session.draftPayload as RequestDraft)
        : {};
    const draft = parseDonorDraft(base, parsed);
    draft.contactPhone ??= normalizePhone(waId);

    if (!draft.bloodGroup || !draft.district || !draft.contactPhone) {
      await saveSession(waId, "REGISTER_DONOR", draft as Record<string, unknown>);
      const missing = [
        !draft.bloodGroup ? "blood group" : null,
        !draft.district ? "your city or district" : null,
        // Channels that do not carry a phone number (Telegram) need it typed.
        !draft.contactPhone ? "your mobile number (98XXXXXXXX)" : null,
      ].filter(Boolean);
      return {
        replies: [
          `Almost there — please send your *${missing.join(" and ")}*.`,
          "Example: _Register donor O+ Butwal_",
        ],
      };
    }

    const donatedRecently = /donated recently|just donated|recently donated/i.test(text);
    // WhatsApp proves the phone number because the WhatsApp id is the number.
    // Telegram, Discord and the web chat only prove the account, so a typed
    // number stays unverified until the free verification flow confirms it.
    const isWeb = waId.startsWith("web:");
    const phoneVerified = !waId.startsWith("tg:") && !isWeb;
    const donor = await registerDonor({
      name: "Volunteer donor",
      bloodGroup: draft.bloodGroup as BloodGroup,
      phone: draft.contactPhone!,
      city: draft.city ?? draft.district,
      district: draft.district,
      waId,
      phoneVerified,
      telegramUserId: waId.startsWith("tg:") ? waId.slice(3) : undefined,
      lastDonatedAt: donatedRecently ? new Date().toISOString() : undefined,
    });
    await clearSession(waId);

    const replies = [
      `🩸 Thank you! You're registered as an *${donor.bloodGroup}* donor in ${donor.city}, ${donor.district}.`,
      `Your donor ID: *${donor.donorCode ?? "not assigned"}*. Save it to link Telegram or Discord: send _LINK ${donor.donorCode ?? "RL-XXXXXX"}_.`,
      "Your number stays private — it is never shown on the site or to other donors.",
      `Donated in the last 90 days? Change your availability any time at ${origin}/donor`,
      `See live requests: ${origin}/`,
    ];
    await logMessage(waId, "OUT", replies.join("\n"));
    return { replies };
  }

  // 4. Status check ------------------------------------------------------------
  if (parsed.intent === "STATUS_CHECK") {
    const request = await getActiveRequestForWaId(waId);
    if (!request) {
      return { replies: ["You have no active request right now.", "Send *NEED* to post one."] };
    }
    const replies = [
      `*${request.shortCode}* — ${request.status} · ${request.bloodGroup} at ${request.hospitalName}`,
      `Live page: ${link(origin, request.shortCode)}`,
    ];
    if (request.status !== "ACTIVE") {
      return { replies };
    }
    replies.push("Reply *DONE* when blood is arranged, or *CANCEL* to close it.");
    await logMessage(waId, "OUT", replies.join("\n"));
    return {
      replies,
      buttons: {
        replyIndex: replies.length - 1,
        buttons: [
          { id: "DONE", title: "Mark Done" },
          { id: "CANCEL", title: "Cancel" },
        ],
      },
    };
  }

  if (/^(hi|hello|namaste|hey|help|start|नमस्ते)$/i.test(text)) {
    return { replies: [HELP_TEXT] };
  }

  return {
    replies: isNe
      ? [
          "मैले बुझिनँ। रगत अनुरोध पोस्ट गर्न, रक्तदाता दर्ता गर्न वा अनुरोध बन्द गर्न सक्छु।",
          HELP_TEXT,
        ]
      : [
          "I didn't catch that. I can post a blood request, register you as a donor, or close a request.",
          HELP_TEXT,
        ],
  };
}
