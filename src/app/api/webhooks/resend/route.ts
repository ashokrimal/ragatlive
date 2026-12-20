import { NextResponse } from "next/server";
import {
  handleResendWebhookEvent,
  resendWebhookConfigured,
  verifyResendWebhook,
} from "@/server/email/webhook";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!resendWebhookConfigured()) {
    return NextResponse.json(
      { error: "Email webhook is not configured." },
      { status: 503 },
    );
  }
  const payload = await request.text();
  const valid = verifyResendWebhook(payload, {
    id: request.headers.get("svix-id"),
    timestamp: request.headers.get("svix-timestamp"),
    signature: request.headers.get("svix-signature"),
  });
  if (!valid) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }
  let event: Record<string, unknown>;
  try {
    event = JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const result = await handleResendWebhookEvent(event).catch(() => ({
    handled: false,
    suppressed: 0,
  }));
  return NextResponse.json({ ok: true, ...result });
}