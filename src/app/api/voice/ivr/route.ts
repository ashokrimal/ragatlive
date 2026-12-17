import { NextResponse } from "next/server";

import { getRequestByCode, recordDonorResponse } from "@/server/db";
import { verifyTwilioSignature } from "@/server/twilio/signature";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function twiml(body: string): NextResponse {
  return new NextResponse(
    `<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`,
    { headers: { "Content-Type": "text/xml" } },
  );
}

async function readParams(request: Request): Promise<URLSearchParams> {
  const url = new URL(request.url);
  const params = new URLSearchParams(url.search);
  if (request.method === "POST") {
    try {
      const form = await request.formData();
      for (const [key, value] of form.entries()) {
        if (typeof value === "string" && !params.has(key)) {
          params.set(key, value);
        }
      }
    } catch {
      // Fall back to query parameters only.
    }
  }
  return params;
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}

async function handle(request: Request) {
  const params = await readParams(request);
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (authToken) {
    const signature = request.headers.get("x-twilio-signature");
    const allParams = Object.fromEntries(params.entries());
    if (!verifyTwilioSignature(request.url, allParams, signature, authToken)) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  const code = params.get("code")?.trim().toUpperCase() ?? "";
  const phone = params.get("phone")?.trim() ?? "";
  const digits = params.get("Digits")?.trim() ?? "";

  const bloodRequest = code ? await getRequestByCode(code) : null;
  if (!bloodRequest || bloodRequest.status !== "ACTIVE") {
    return twiml("<Say>Sorry, this request is no longer active. Goodbye.</Say><Hangup/>");
  }

  if (digits) {
    const response = digits === "1" ? "OFFERED" : digits === "2" ? "DECLINED" : null;
    if (response && phone) {
      await recordDonorResponse(bloodRequest.id, phone, response).catch(() => false);
    }
    const text =
      response === "OFFERED"
        ? "Thank you. We have recorded your offer. Goodbye."
        : response === "DECLINED"
          ? "Thank you. We have recorded your reply. Goodbye."
          : "Sorry, that was not a valid choice. Goodbye.";
    return twiml(`<Say>${escapeXml(text)}</Say><Hangup/>`);
  }

  const action = new URL(request.url);
  action.searchParams.set("code", code);
  if (phone) action.searchParams.set("phone", phone);

  const prompt = `Ragat Live alert. ${bloodRequest.bloodGroup} blood is needed, ${bloodRequest.unitsNeeded} units, at ${bloodRequest.hospitalName}, ${bloodRequest.city}. Press 1 if you can donate, or 2 if you cannot.`;
  return twiml(
    `<Say>${escapeXml(prompt)}</Say>` +
      `<Gather numDigits="1" action="${escapeXml(action.pathname + action.search)}" method="POST">` +
      `<Say>Press 1 to donate, or 2 to decline.</Say>` +
      `</Gather>` +
      `<Say>No response received. Goodbye.</Say><Hangup/>`,
  );
}