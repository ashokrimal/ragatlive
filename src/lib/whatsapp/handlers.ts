import { parseWhatsAppMessage } from "@/lib/ai/parseWhatsAppMessage";
import {
  draftMissing,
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
  registerDonor,
  recordDonorDonation,
  saveSession,
  setDonorAvailability,
  setRequestStatus,
} from "@/lib/db";
import { buildShareMessage } from "@/lib/share";
import type { BloodGroup } from "@/lib/types";
import { maskPhone, normalizePhone } from "@/lib/utils";

export interface BotResult {
  replies: string[];
  code?: string;
}

const HELP = [
  "🩸 *RagatLive* — blood requests, live on the web.",
  "",
  "Try one of these:",
  "• _O+ ragat chahiyo Lumbini Hospital Butwal urgent 9841234567_",
  "• _Register donor A+ Kathmandu_",
  "• _DONE_ — to close your active request",
  "• _STATUS_ — to check your live request",
].join("\n");

function link(origin: string, code: string) {
  return `${origin}/r/${code}`;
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
  const command = text.match(/^(FULFILL|CANCEL|PAUSE|RESUME)_([A-Z0-9]+)$/i);
  if (command?.[1].toUpperCase() === "PAUSE" || /^(pause|stop alerts)$/i.test(text)) {
    const donor = await setDonorAvailability(waId, false);
    return { replies: [donor ? "Donor alerts are paused. Reply RESUME when you want to receive matching requests again." : "I could not find a donor profile for this WhatsApp number. Send REGISTER DONOR first."] };
  }
  if (command?.[1].toUpperCase() === "RESUME" || /^(resume|start alerts)$/i.test(text)) {
    const donor = await setDonorAvailability(waId, true);
    if (!donor) return { replies: ["I could not find a donor profile for this WhatsApp number. Send REGISTER DONOR first."] };
    if (!donor.isAvailable && donor.lastDonatedAt && Date.now() - new Date(donor.lastDonatedAt).getTime() < 90 * 24 * 60 * 60 * 1000) {
      const eligible = new Date(new Date(donor.lastDonatedAt).getTime() + 90 * 24 * 60 * 60 * 1000).toLocaleDateString("en-NP");
      return { replies: ["Your 90-day donation cooldown is still active. Alerts can resume after " + eligible + "."] };
    }
    return { replies: ["Your donor alerts are active again. Thank you for being part of RagatLive."] };
  }
  if (/^(donated|i donated|maile rakta dan gare|रक्तदान गरेँ|रक्तदान गरें)$/i.test(text)) {
    const donation = await recordDonorDonation(waId);
    return { replies: [donation ? "Thank you for donating! Your donor alerts are paused for 90 days, until " + new Date(donation.eligibleAgainAt).toLocaleDateString("en-NP") + "." : "I could not find a donor profile for this WhatsApp number. Please register as a donor first."] };
  }
  const parsed = parseMessage(text);
  if (command?.[1].toUpperCase() === "FULFILL") parsed.intent = "MARK_FULFILLED";
  const aiParsed = await parseWhatsAppMessage(text);
  if (["CREATE_REQUEST", "REGISTER_DONOR", "MARK_FULFILLED", "STATUS_CHECK"].includes(aiParsed.intent)) {
    parsed.intent = aiParsed.intent as typeof parsed.intent;
  }
  parsed.bloodGroup = aiParsed.bloodGroup ?? parsed.bloodGroup;
  parsed.hospitalName = aiParsed.hospital ?? parsed.hospitalName;
  parsed.unitsNeeded = aiParsed.units ?? parsed.unitsNeeded;
  parsed.urgency = aiParsed.urgency ?? parsed.urgency;
  // Only enrich a location when the deterministic Nepal location catalogue recognizes it.
  if (aiParsed.cityOrDistrict && !parsed.district) {
    const locationParsed = parseMessage(`${text} ${aiParsed.cityOrDistrict}`);
    parsed.city = locationParsed.city ?? parsed.city;
    parsed.district = locationParsed.district ?? parsed.district;
  }
  const session = await getSession(waId);

  // 1. Closing a request -------------------------------------------------------
  if (parsed.intent === "MARK_FULFILLED") {
    const mentioned = text.match(/\bR\d{3,6}\b/i)?.[0];
    const request = mentioned
      ? await getRequestByCode(mentioned)
      : await getActiveRequestForWaId(waId);

    if (!request) {
      return {
        replies: [
          "I couldn't find an active request on this number.",
          "Send *NEED* to post one, or *HELP* to see what I can do.",
        ],
      };
    }

    if (request.requesterWaId !== waId && request.contactPhone !== waId) {
      return {
        replies: [
          `Only the family who posted ${request.shortCode} can close it from this number.`,
          `Open ${link(origin, request.shortCode)} and confirm the last 4 digits instead.`,
        ],
      };
    }

    const updated = await setRequestStatus(request.shortCode, "FULFILLED");
    await clearSession(waId);
    const replies = [
      `✅ Thank you! ${request.shortCode} is now marked FULFILLED on the website.`,
      `Contact number hidden: ${maskPhone(updated?.contactPhone)}. Donor alerts have stopped.`,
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
          "Example: _O+ 2 units Lumbini Provincial Hospital Butwal 9841234567_",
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
    });

    await clearSession(waId);
    const replies = [
      `✅ *${request.shortCode} is live* — ${request.bloodGroup} · ${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""}`,
      `${request.hospitalName}, ${request.city} (${request.district})`,
      "",
      `Live page: ${link(origin, request.shortCode)}`,
      "",
      "Forward this to your groups:",
      buildShareMessage(request, origin),
      "",
      "Reply *DONE* the moment blood is arranged — the page updates instantly and your number is hidden.",
    ];
    await logMessage(waId, "OUT", replies.join("\n"));
    return { replies, code: request.shortCode };
  }

  // 3. Donor registration ------------------------------------------------------
  if (parsed.intent === "REGISTER_DONOR") {
    const base: RequestDraft =
      session?.currentIntent === "REGISTER_DONOR"
        ? (session.draftPayload as RequestDraft)
        : {};
    const draft = parseDonorDraft(base, parsed);
    draft.contactPhone ??= normalizePhone(waId);

    if (!draft.bloodGroup || !draft.district) {
      await saveSession(waId, "REGISTER_DONOR", draft as Record<string, unknown>);
      const missing = [
        !draft.bloodGroup ? "blood group" : null,
        !draft.district ? "your city or district" : null,
      ].filter(Boolean);
      return {
        replies: [
          `Almost there — please send your *${missing.join(" and ")}*.`,
          "Example: _Register donor O+ Butwal_",
        ],
      };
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

    const replies = [
      `🩸 Thank you! You're registered as an *${donor.bloodGroup}* donor in ${donor.city}, ${donor.district}.`,
      "You'll only be messaged when a matching request is posted nearby — one alert per request, never spam.",
      "Donated in the last 90 days? Reply *PAUSE* and we'll hold alerts until you're eligible.",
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
    return {
      replies: [
        `*${request.shortCode}* — ${request.status} · ${request.bloodGroup} at ${request.hospitalName}`,
        `Live page: ${link(origin, request.shortCode)}`,
        "Reply *DONE* when blood is arranged.",
      ],
    };
  }

  if (/^(hi|hello|namaste|hey|help|start|नमस्ते)$/i.test(text)) {
    return { replies: [HELP] };
  }

  return {
    replies: [
      "I didn't catch that. I can post a blood request, register you as a donor, or close a request.",
      HELP,
    ],
  };
}
