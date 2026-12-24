import { NextResponse } from "next/server";

import {
  createContactRelay,
  getDonorByPhone,
  getLatestActiveAlertForDonor,
  recordDonorResponse,
} from "@/server/db";
import { donorOfferedText, telegramChatId } from "@/features/telegram/alerts";
import { sendDiscordMessage } from "@/features/discord/alerts";
import { sendWhatsAppText } from "@/features/whatsapp/client";
import { sendTelegramMessage } from "@/features/telegram/client";
import { normalizePhone } from "@/shared/utils";
import { isEligibleDonor, toEligibilityDonor } from "@/shared/donor-eligibility";
import { verifyTwilioSignature } from "@/server/twilio/signature";

export const dynamic = "force-dynamic";

function twiml(message: string): NextResponse {
  return new NextResponse(
    `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${message}</Message></Response>`,
    { headers: { "Content-Type": "text/xml" } },
  );
}

function isOffer(text: string): boolean {
  return /^(yes|y|can donate|i can donate|i can help|available)$/i.test(text.trim());
}

function isDecline(text: string): boolean {
  return /^(no|n|not now|can't|cannot|busy|no thanks)$/i.test(text.trim());
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const params: Record<string, string> = {};
  if (form) {
    for (const [key, value] of form.entries()) {
      if (typeof value === "string") params[key] = value;
    }
  }

  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!authToken) {
    console.error(
      "[ragatlive] TWILIO_AUTH_TOKEN is not set; refusing an unverified webhook POST",
    );
    return new NextResponse("Webhook is not configured.", { status: 503 });
  }
  const signature = request.headers.get("x-twilio-signature");
  if (!verifyTwilioSignature(request.url, params, signature, authToken)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const from = normalizePhone(params.From ?? "") ?? params.From?.trim() ?? "";
  const body = params.Body?.trim() ?? "";

  if (!from || !body) {
    return twiml("Missing sender or message.");
  }

  const target = await getLatestActiveAlertForDonor(from).catch(() => null);
  if (!target) {
    return twiml("No active request found for this number.");
  }

  const offer = isOffer(body);
  const decline = isDecline(body);
  if (!offer && !decline) {
    return twiml("Reply YES to donate or NO if you cannot.");
  }

  if (offer) {
    const donor = await getDonorByPhone(from).catch(() => null);
    if (donor && !isEligibleDonor(toEligibilityDonor(donor))) {
      return twiml(
        "You are not eligible to donate right now. Please wait for the 90-day recovery period or update your health screening, then try again.",
      );
    }
  }

  await recordDonorResponse(
    target.requestId,
    target.phone,
    offer ? "OFFERED" : "DECLINED",
  ).catch(() => false);

  if (offer) {
    const donor = await getDonorByPhone(from).catch(() => null);
    const relay = await createContactRelay({
      requestId: target.requestId,
      donorPhone: from,
      donorWaId: null,
      requesterWaId: target.requesterWaId,
    }).catch(() => null);

    if (relay && target.requesterWaId && target.requesterWaId !== from) {
      const msg = donorOfferedText(
        {
          shortCode: target.shortCode,
          bloodGroup: target.bloodGroup,
          hospitalName: target.hospitalName,
          city: target.city,
        },
        donor?.bloodGroup,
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

    return twiml(
      relay
        ? `Thank you. Your offer has been recorded. Your relay code is ${relay.code}.`
        : "Thank you. Your offer has been recorded.",
    );
  }

  return twiml("Thank you. Your reply has been recorded.");
}