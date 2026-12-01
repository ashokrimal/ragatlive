import { NextResponse } from "next/server";
import { LIMITS, rateLimit } from "@/lib/rate-limit";
import { handleIncomingMessage } from "@/lib/whatsapp/handlers";
import { sendWhatsAppText } from "@/lib/whatsapp/client";

export const dynamic = "force-dynamic";

/** Meta webhook verification handshake. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === "subscribe" && token && expected && token === expected) {
    return new Response(challenge ?? "", { status: 200 });
  }

  return NextResponse.json(
    {
      error: "Verification failed.",
      hint: "Set WHATSAPP_VERIFY_TOKEN and subscribe the app to this callback URL.",
    },
    { status: 403 },
  );
}

interface MetaWebhookBody {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      value?: {
        metadata?: { display_phone_number?: string };
        messages?: Array<{
          from?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string };
          interactive?: {
            button_reply?: { title?: string };
            list_reply?: { title?: string };
          };
        }>;
      };
    }>;
  }>;
}

export async function POST(request: Request) {
  let body: MetaWebhookBody;
  try {
    body = (await request.json()) as MetaWebhookBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const origin = new URL(request.url).origin;

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const message of change.value?.messages ?? []) {
        const from = message.from;
        if (!from) continue;

        // One sender cannot flood the bot (and our outbound quota).
        const allowed = await rateLimit(
          `wa:${from}`,
          LIMITS.whatsappMessagePerSender,
        );
        if (!allowed.allowed) {
          console.warn(`[ragatlive] rate limited WhatsApp sender ${from}`);
          continue;
        }

        const text =
          message.text?.body ??
          message.button?.text ??
          message.interactive?.button_reply?.title ??
          message.interactive?.list_reply?.title;

        if (!text || message.type === "audio") {
          if (message.type === "audio") {
            await sendWhatsAppText(
              from,
              "I can't listen to voice notes yet — please type your request. Example: O+ ragat chahiyo Lumbini Hospital Butwal 98XXXXXXXX",
            );
          }
          continue;
        }

        try {
          const result = await handleIncomingMessage(from, text, origin);
          for (const reply of result.replies) {
            await sendWhatsAppText(from, reply);
          }
        } catch (error) {
          console.error("[ragatlive] webhook handler failed", error);
        }
      }
    }
  }

  // Meta requires a fast 200 regardless of downstream failures.
  return NextResponse.json({ received: true });
}
