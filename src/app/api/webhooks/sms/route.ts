import { NextResponse } from "next/server";

import { getLatestActiveAlertForDonor, recordDonorResponse } from "@/server/db";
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
  if (authToken) {
    const signature = request.headers.get("x-twilio-signature");
    if (!verifyTwilioSignature(request.url, params, signature, authToken)) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  const from = params.From?.trim() ?? "";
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

  await recordDonorResponse(
    target.requestId,
    target.phone,
    offer ? "OFFERED" : "DECLINED",
  ).catch(() => false);

  return twiml(
    offer
      ? "Thank you. Your offer has been recorded."
      : "Thank you. Your reply has been recorded.",
  );
}