import { NextResponse } from "next/server";
import { LIMITS, rateLimit } from "@/lib/rate-limit";
import { handleIncomingMessage } from "@/lib/whatsapp/handlers";
import { sendListMessage, sendReplyButtons, sendTextMessage } from "@/lib/whatsapp/client";
import { claimWhatsAppMessage } from "@/lib/whatsapp/idempotency";
import { recordWhatsAppMessageStatus } from "@/lib/db";
import { verifyWhatsAppSignature } from "@/lib/whatsapp/signature";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface MetaMessage {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string; payload?: string };
  interactive?: {
    type?: string;
    button_reply?: { id?: string; title?: string };
    list_reply?: { id?: string; title?: string };
  };
}

interface MetaWebhookBody {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      value?: {
        statuses?: Array<{ id?: string; status?: string; timestamp?: string; errors?: Array<{ code?: string | number; title?: string }> }>;
        messages?: MetaMessage[];
      };
    }>;
  }>;
}


export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === "subscribe" && token && expected && token === expected && challenge) {
    return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return NextResponse.json({ error: "Verification failed." }, { status: 403 });
}

export async function POST(request: Request) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    console.error("[ragatlive] WHATSAPP_APP_SECRET is not configured.");
    return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });
  }

  // Verify the exact bytes Meta signed. Never parse or re-serialize before this check.
  const rawBody = Buffer.from(await request.arrayBuffer());
  if (!verifyWhatsAppSignature(rawBody, request.headers.get("x-hub-signature-256"), appSecret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let body: MetaWebhookBody;
  try {
    body = JSON.parse(rawBody.toString("utf8")) as MetaWebhookBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (body.object !== "whatsapp_business_account") {
    return NextResponse.json({ received: true });
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      // Delivery/read/failure status callbacks are acknowledged without AI or message handling.
      if (change.value?.statuses?.length) {
        for (const status of change.value.statuses) {
          if (
            status.id &&
            (status.status === "sent" || status.status === "delivered" ||
              status.status === "read" || status.status === "failed")
          ) {
            try {
              await recordWhatsAppMessageStatus({
                wamid: status.id,
                status: status.status,
                timestamp: status.timestamp,
                errorCode: status.errors?.[0]?.code,
                errorTitle: status.errors?.[0]?.title,
              });
            } catch (error) {
              console.error("[ragatlive] could not persist WhatsApp delivery status", {
                name: error instanceof Error ? error.name : "UnknownError",
              });
            }
          }
        }
      }

      for (const message of change.value?.messages ?? []) {
        const from = message.from;
        const wamid = message.id;
        if (!from || !wamid) continue;

        try {
          const firstDelivery = await claimWhatsAppMessage(wamid);
          if (!firstDelivery) continue;
        } catch (error) {
          // Fail closed: a database outage must not turn retries into duplicate requests.
          console.error("[ragatlive] could not claim WhatsApp message ID", { name: error instanceof Error ? error.name : "UnknownError" });
          return NextResponse.json({ error: "Temporary webhook processing failure." }, { status: 503 });
        }

        const allowed = await rateLimit(`wa:${from}`, LIMITS.whatsappMessagePerSender);
        if (!allowed.allowed) {
          console.warn("[ragatlive] WhatsApp sender rate limited", { senderSuffix: from.slice(-4) });
          continue;
        }

        // Interactive IDs are deterministic commands; do not send button titles to NLP.
        const interactiveId =
          message.interactive?.button_reply?.id ??
          message.interactive?.list_reply?.id ??
          message.button?.payload;
        const text = interactiveId ??
          message.text?.body ??
          message.button?.text ??
          message.interactive?.button_reply?.title ??
          message.interactive?.list_reply?.title;

        if (message.type === "audio") {
          await sendTextMessage(from, "I can't process voice notes yet. Please type your request.");
          continue;
        }
        if (message.type !== "text" && message.type !== "interactive" && message.type !== "button") {
          continue;
        }
        if (!text) continue;

        try {
          const result = await handleIncomingMessage(from, text, origin);
          for (const reply of result.replies) await sendTextMessage(from, reply);
          if (result.interactive?.type === "buttons") {
            await sendReplyButtons(from, result.interactive.body, result.interactive.buttons);
          } else if (result.interactive?.type === "list") {
            await sendListMessage(from, result.interactive.body, result.interactive.buttonText, result.interactive.sections);
          }
        } catch (error) {
          console.error("[ragatlive] WhatsApp message handler failed", {
            wamid,
            error: error instanceof Error ? error.name : "UnknownError",
          });
        }
      }
    }
  }

  return NextResponse.json({ received: true });
}
