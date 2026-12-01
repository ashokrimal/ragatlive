import { parseWhatsAppMessage } from "@/lib/ai/parseWhatsAppMessage";
import {
  mergeDraft,
  parseDonorDraft,
  parseMessage,
  type RequestDraft,
} from "@/lib/ai/parser";
import {
  clearSession,
  countRecentActiveRequestsForWaId,
  createRequest,
  getActiveRequestForWaId,
  getRequestByCode,
  getSession,
  logMessage,
  recordDonorDonation,
  registerDonor,
  registerDonorResponse,
  saveSession,
  setDonorAvailability,
  setRequestStatus,
  verifyRequestByWhatsApp,
} from "@/lib/db";
import { buildShareMessage } from "@/lib/share";
import { BLOOD_GROUPS, type BloodGroup } from "@/lib/types";
import { maskPhone, normalizePhone } from "@/lib/utils";

type ReplyButton = { id: string; title: string };
type ListRow = { id: string; title: string; description?: string };
export type BotInteractive =
  | { type: "buttons"; body: string; buttons: ReplyButton[] }
  | { type: "list"; body: string; buttonText: string; sections: Array<{ title: string; rows: ListRow[] }> };

export interface BotResult {
  replies: string[];
  code?: string;
  interactive?: BotInteractive;
}

const HELP = [
  "🩸 *RagatLive* — blood requests, live on the web.",
  "",
  "Try one of these:",
  "• _O+ ragat chahiyo Lumbini Hospital Butwal urgent_",
  "• _Register donor A+ Butwal_",
  "• _Confirm #R482_ — verify a web request",
  "• _Donate #R482_ — respond to a request",
  "• _DONE_ — close your active request",
  "• _PAUSE_ / _RESUME_ — manage donor alerts",
].join("\n");

function link(origin: string, code: string) {
  return `${origin.replace(/\/$/, "")}/r/${code}`;
}

function normalizeCode(raw: string | undefined): string | null {
  if (!raw) return null;
  const value = raw.toUpperCase().replace(/^#/, "");
  if (/^R?\d{3,6}$/.test(value)) return value.startsWith("R") ? value : `R${value}`;
  return null;
}

function bloodGroupMenu(flow: "REQUEST" | "DONOR", nepali = false): BotInteractive {
  return {
    type: "list",
    body: nepali
      ? flow === "REQUEST" ? "कुन रक्त समूह चाहिएको हो? एउटा विकल्प छान्नुहोस्।" : "दाता दर्ताका लागि आफ्नो रक्त समूह छान्नुहोस्।"
      : flow === "REQUEST" ? "Which blood group is needed? Choose one option." : "Choose your blood group to register as a donor.",
    buttonText: "Choose blood group",
    sections: [{
      title: "Blood groups",
      rows: BLOOD_GROUPS.map((group) => ({
        id: `BG_${group.replace("+", "POS").replace("-", "NEG")}`,
        title: group,
      })),
    }],
  };
}

function groupFromInteractiveId(value: string): BloodGroup | null {
  const match = value.match(/^BG_(AB|A|B|O)(POS|NEG)$/i);
  if (!match) return null;
  const group = `${match[1].toUpperCase()}${match[2].toUpperCase() === "POS" ? "+" : "-"}`;
  return (BLOOD_GROUPS as readonly string[]).includes(group) ? group as BloodGroup : null;
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-NP", { dateStyle: "medium", timeZone: "Asia/Kathmandu" }).format(new Date(value));
}

export async function handleIncomingMessage(
  waIdRaw: string,
  textRaw: string,
  origin = "",
): Promise<BotResult> {
  const waId = normalizePhone(waIdRaw) ?? waIdRaw.replace(/[^\d+]/g, "");
  const text = textRaw.trim();
  if (!text) return { replies: ["Please send a message so I can help."] };

  await logMessage(waId, "IN", text);

  if (/^(hi|hello|namaste|hey|help|start|नमस्ते)$/i.test(text)) {
    return { replies: [HELP] };
  }

  // Interactive menu IDs are deterministic and never sent to Gemini.
  const selectedGroup = groupFromInteractiveId(text);
  const confirmMatch = text.match(/^confirm\s*#?\s*(R?\d{3,6})$/i);
  const donateMatch = text.match(/^donate\s*#?\s*(R?\d{3,6})$/i);
  const fulfillMatch = text.match(/^FULFILL_([A-Z0-9]+)$/i);
  const cancelMatch = text.match(/^CANCEL_([A-Z0-9]+)$/i);
  const pauseCommand = /^PAUSE_ALERTS$|^pause$|^stop alerts$/i.test(text);
  const resumeCommand = /^RESUME_ALERTS$|^resume$|^start alerts$/i.test(text);
  const donationCommand = /^DONATED$|^(i donated|donated|maile rakta dan gare|रक्तदान गरेँ|रक्तदान गरें)$/i.test(text);

  if (confirmMatch) {
    const code = normalizeCode(confirmMatch[1])!;
    const verified = await verifyRequestByWhatsApp(code, waId);
    if (!verified) {
      return { replies: ["I couldn't verify this request. Please use the same WhatsApp number entered as the family contact when posting it, and check the request code."] };
    }
    return {
      replies: [
        `✅ Request *${verified.shortCode}* is now phone-verified and published on the live RagatLive board.`,
        `Track it here: ${link(origin, verified.shortCode)}`,
      ],
      interactive: {
        type: "buttons",
        body: "You can update the request when blood has been arranged.",
        buttons: [
          { id: `FULFILL_${verified.shortCode}`, title: "Mark Fulfilled" },
          { id: `CANCEL_${verified.shortCode}`, title: "Cancel Request" },
        ],
      },
    };
  }

  if (donateMatch) {
    const code = normalizeCode(donateMatch[1])!;
    const result = await registerDonorResponse(code, waId);
    if (!result.accepted) {
      const replies: Record<string, string> = {
        REGISTER: "Please register as a donor first. Send: Register donor O+ Butwal.",
        COOLDOWN: "Your donor profile is paused or within the 90-day recovery period, so this request cannot be accepted yet.",
        INCOMPATIBLE: "Your registered blood group is not listed as compatible with this request.",
        ALREADY_RESPONDED: "You've already responded to this request. The family contact was shared in your earlier confirmation.",
        NOT_FOUND: "This request is no longer active or has not been verified yet.",
      };
      return { replies: [replies[result.reason ?? "NOT_FOUND"]] };
    }
    return {
      replies: [
        `Thank you for responding to *${code}*. Please contact the family at ${result.requesterPhone} to coordinate directly.`,
        "Please confirm availability and hospital details with the family before travelling.",
      ],
    };
  }

  if (pauseCommand) {
    const donor = await setDonorAvailability(waId, false);
    return { replies: [donor ? "Donor alerts are paused. Reply RESUME when you want matching requests again." : "I couldn't find a donor profile for this WhatsApp number. Send REGISTER DONOR first."] };
  }

  if (resumeCommand) {
    const donor = await setDonorAvailability(waId, true);
    if (!donor) return { replies: ["I couldn't find a donor profile for this WhatsApp number. Send REGISTER DONOR first."] };
    if (!donor.isAvailable && donor.lastDonatedAt && Date.now() - new Date(donor.lastDonatedAt).getTime() < 90 * 24 * 60 * 60 * 1000) {
      const eligible = donor.eligibleAgainAt ?? new Date(new Date(donor.lastDonatedAt).getTime() + 90 * 24 * 60 * 60 * 1000).toISOString();
      return { replies: [`Your 90-day donation cooldown is active. Alerts can resume after ${dateLabel(eligible)}.`] };
    }
    return { replies: ["Your donor alerts are active again. Thank you for being part of RagatLive."] };
  }

  if (donationCommand) {
    const donation = await recordDonorDonation(waId);
    return {
      replies: [donation
        ? donation.alreadyInCooldown
          ? `Your donation is already recorded. Your 90-day cooldown ends on ${dateLabel(donation.eligibleAgainAt)}.`
          : `Thank you for donating! Your donor alerts are paused for the 90-day recovery period, until ${dateLabel(donation.eligibleAgainAt)}.`
        : "I couldn't find a donor profile for this WhatsApp number. Please register as a donor first."],
    };
  }

  const commandCode = fulfillMatch?.[1] ?? cancelMatch?.[1];
  const parsed = parseMessage(text);
  const session = await getSession(waId);

  if (selectedGroup) {
    parsed.bloodGroup = selectedGroup;
    if (session?.currentIntent === "REGISTER_DONOR") parsed.intent = "REGISTER_DONOR";
    else if (session?.currentIntent === "CREATE_REQUEST") parsed.intent = "CREATE_REQUEST";
  }

  if (fulfillMatch || /^(done|found|fulfilled|milisakyo|bhetiyo|भेटियो)$/i.test(text)) {
    parsed.intent = "MARK_FULFILLED";
  } else if (cancelMatch) {
    parsed.intent = "MARK_FULFILLED";
  }

  // Continue an unfinished 30-minute flow even when the next message is only
  // a blood group, place, or hospital name and contains no intent keyword.
  if (
    parsed.intent === "UNKNOWN" &&
    (session?.currentIntent === "CREATE_REQUEST" || session?.currentIntent === "REGISTER_DONOR")
  ) {
    parsed.intent = session.currentIntent;
  }

  const isInteractive = Boolean(
    selectedGroup || fulfillMatch || cancelMatch ||
    parsed.intent === "MARK_FULFILLED" || parsed.intent === "STATUS_CHECK"
  );
  const aiParsed = isInteractive
    ? null
    : await parseWhatsAppMessage(text);
  const nepaliReply = aiParsed?.replyLanguage === "ne" || session?.draftPayload.replyLanguage === "ne";

  if (aiParsed) {
    if (aiParsed.intent === "LOG_DONATION") {
      const donation = await recordDonorDonation(waId);
      return { replies: [donation
        ? donation.alreadyInCooldown
          ? `Your donation is already recorded. Your 90-day cooldown ends on ${dateLabel(donation.eligibleAgainAt)}.`
          : `Thank you for donating! Your 90-day cooldown ends on ${dateLabel(donation.eligibleAgainAt)}.`
        : "Please register as a donor before logging a donation."] };
    }
    if (aiParsed.intent === "PAUSE_DONOR") {
      const donor = await setDonorAvailability(waId, false);
      return { replies: [donor ? "Donor alerts are paused." : "Please register as a donor first."] };
    }
    if (aiParsed.intent === "RESUME_DONOR") {
      const donor = await setDonorAvailability(waId, true);
      return { replies: [donor?.isAvailable ? "Donor alerts are active again." : "Please check your registration and 90-day cooldown."] };
    }
    if (aiParsed.intent === "CREATE_REQUEST" || aiParsed.intent === "REGISTER_DONOR" || aiParsed.intent === "MARK_FULFILLED") {
      parsed.intent = aiParsed.intent;
    }
    parsed.bloodGroup = aiParsed.bloodGroup ?? parsed.bloodGroup;
    parsed.hospitalName = aiParsed.hospital ?? parsed.hospitalName;
    parsed.unitsNeeded = aiParsed.units ?? parsed.unitsNeeded;
    if (aiParsed.urgency) parsed.urgency = aiParsed.urgency;
    if (aiParsed.cityOrDistrict && !parsed.district) {
      const locationParsed = parseMessage(`${text} ${aiParsed.cityOrDistrict}`);
      parsed.city = locationParsed.city ?? parsed.city;
      parsed.district = locationParsed.district ?? parsed.district;
    }
  }

  // Mark/cancel requests. A request can only be changed by its verified
  // requester WhatsApp number, never by an arbitrary person who knows the code.
  if (parsed.intent === "MARK_FULFILLED") {
    const mentioned = normalizeCode(commandCode ?? text.match(/\bR?\d{3,6}\b/i)?.[0]);
    const request = mentioned ? await getRequestByCode(mentioned) : await getActiveRequestForWaId(waId);
    if (!request || request.status !== "ACTIVE") {
      return { replies: ["I couldn't find an active request on this number. Send HELP for instructions."] };
    }
    if (!request.isVerified) {
      return { replies: [`Please verify request ${request.shortCode} first by sending Confirm #${request.shortCode} from this WhatsApp number.`] };
    }
    if (normalizePhone(request.requesterWaId ?? request.contactPhone) !== waId) {
      return { replies: [`Only the family who posted ${request.shortCode} can update it from this WhatsApp number.`] };
    }
    const updated = await setRequestStatus(request.shortCode, cancelMatch ? "CANCELLED" : "FULFILLED");
    await clearSession(waId);
    if (cancelMatch) {
      return { replies: [`Request ${request.shortCode} has been cancelled.`] };
    }
    return {
      replies: [
        `✅ Thank you! ${request.shortCode} is now marked FULFILLED on the website.`,
        `Contact number hidden: ${maskPhone(updated?.contactPhone)}.`,
        "If a registered donor helped, ask them to send DONATED from their registered WhatsApp number so we can record their 90-day cooldown.",
        link(origin, request.shortCode),
      ],
    };
  }

  // New blood request / continuation.
  if (parsed.intent === "CREATE_REQUEST") {
    const base: RequestDraft = session?.currentIntent === "CREATE_REQUEST"
      ? session.draftPayload as RequestDraft
      : {};
    const draft = mergeDraft(base, parsed);
    draft.contactPhone = normalizePhone(waId) ?? draft.contactPhone ?? null;
    const missing: string[] = [];
    if (!draft.bloodGroup) missing.push("blood group");
    if (!draft.district) missing.push("city or district");
    if (!draft.hospitalName) missing.push("hospital name");

    if (missing.length) {
      await saveSession(waId, "CREATE_REQUEST", { ...draft, replyLanguage: nepaliReply ? "ne" : "en" });
      if (!draft.bloodGroup) {
        return {
          replies: ["Let's create your blood request."],
          interactive: bloodGroupMenu("REQUEST", nepaliReply),
        };
      }
      return {
        replies: [
          nepaliReply
            ? missing.includes("hospital name") && missing.includes("city or district")
              ? "कुन शहर वा जिल्ला र कुन अस्पतालमा रगत चाहिएको हो? दुवै एउटै सन्देशमा पठाउनुहोस्।"
              : missing[0] === "hospital name" ? "कृपया अस्पतालको नाम पठाउनुहोस्।" : "कृपया आफ्नो शहर वा जिल्ला पठाउनुहोस्।"
            : missing.includes("hospital name") && missing.includes("city or district")
              ? "Which city or district and which hospital should donors go to? You can send both in one message."
              : `Please send the ${missing[0]}.`,
        ],
      };
    }

    const activeRecentRequests = await countRecentActiveRequestsForWaId(waId);
    if (activeRecentRequests >= 3) {
      return { replies: ["You already have 3 active blood requests from this number in the last 24 hours. Please update or close an existing request before creating another."] };
    }

    const request = await createRequest({
      bloodGroup: draft.bloodGroup as BloodGroup,
      unitsNeeded: draft.unitsNeeded ?? 1,
      urgency: draft.urgency ?? "URGENT",
      patientName: draft.patientName ?? null,
      hospitalName: draft.hospitalName as string,
      city: draft.city ?? draft.district!,
      district: draft.district!,
      contactPhone: draft.contactPhone!,
      requesterWaId: waId,
      source: "WHATSAPP",
      expiresInHours: 12,
      isVerified: true,
    });
    await clearSession(waId);
    return {
      replies: [
        `✅ *${request.shortCode} is live* — ${request.bloodGroup} · ${request.unitsNeeded} unit(s).`,
        `${request.hospitalName}, ${request.city} (${request.district})`,
        `Live tracking: ${link(origin, request.shortCode)}`,
        "Forward this message to local groups:",
        buildShareMessage(request, origin),
      ],
      code: request.shortCode,
      interactive: {
        type: "buttons",
        body: "Update this request when blood is arranged.",
        buttons: [
          { id: `FULFILL_${request.shortCode}`, title: "Mark Fulfilled" },
          { id: `CANCEL_${request.shortCode}`, title: "Cancel Request" },
        ],
      },
    };
  }

  // Donor registration / continuation.
  if (parsed.intent === "REGISTER_DONOR") {
    const base: RequestDraft = session?.currentIntent === "REGISTER_DONOR"
      ? session.draftPayload as RequestDraft
      : {};
    const draft = parseDonorDraft(base, parsed);
    draft.contactPhone = normalizePhone(waId) ?? draft.contactPhone ?? null;

    if (!draft.bloodGroup || !draft.district) {
      await saveSession(waId, "REGISTER_DONOR", { ...draft, replyLanguage: nepaliReply ? "ne" : "en" });
      if (!draft.bloodGroup) {
        return {
          replies: ["Let's register you as a volunteer donor."],
          interactive: bloodGroupMenu("DONOR", nepaliReply),
        };
      }
      return { replies: [nepaliReply ? "तपाईं कुन शहर वा जिल्लामा हुनुहुन्छ? कृपया नाम पठाउनुहोस्।" : "Which city or district are you in? Please send your city or district name."] };
    }

    const donor = await registerDonor({
      name: "Volunteer donor",
      bloodGroup: draft.bloodGroup as BloodGroup,
      phone: draft.contactPhone!,
      city: draft.city ?? draft.district,
      district: draft.district,
      waId,
    });
    await clearSession(waId);
    const donorReplies = [
      `🩸 Thank you! You're registered as an *${donor.bloodGroup}* donor in ${donor.city}, ${donor.district}.`,
      donor.isAvailable
        ? "Your details are used only to match nearby blood requests. You can pause or resume alerts at any time."
        : `Your profile is saved, but donor alerts are paused for the 90-day recovery period${donor.eligibleAgainAt ? ` until ${dateLabel(donor.eligibleAgainAt)}` : ""}.`,
    ];
    return {
      replies: donorReplies,
      ...(donor.isAvailable ? {
        interactive: {
          type: "buttons" as const,
          body: "Manage your donor alerts.",
          buttons: [{ id: "PAUSE_ALERTS", title: "Pause Alerts" }],
        },
      } : {}),
    };
  }

  if (parsed.intent === "STATUS_CHECK") {
    const request = await getActiveRequestForWaId(waId);
    if (!request) return { replies: ["You have no active request right now. Send NEED to post one."] };
    return { replies: [`*${request.shortCode}* — ${request.status} · ${request.bloodGroup} at ${request.hospitalName}`, `Live page: ${link(origin, request.shortCode)}`] };
  }

  if (/^(hi|hello|namaste|hey|help|start|नमस्ते)$/i.test(text) || aiParsed?.intent === "HELP") {
    return { replies: [HELP] };
  }

  return {
    replies: ["I didn't catch that. I can post a blood request, register you as a donor, verify a web request, or respond to a request.", HELP],
  };
}
