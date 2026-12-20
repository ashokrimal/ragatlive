import { NextResponse } from "next/server";
import { claimWhatsAppMessage, recordWhatsAppDelivery } from "@/server/db";
import { LIMITS, rateLimit } from "@/server/rate-limit";
import { handleIncomingMessage } from "@/features/whatsapp/handlers";
import { sendWhatsAppButtons, sendWhatsAppText } from "@/features/whatsapp/client";
import { dictionaries } from "@/shared/i18n";
import type { Lang } from "@/shared/i18n";
import {
  SIGNATURE_HEADER,
  verifyMetaSignature,
} from "@/features/whatsapp/signature";
import { deliveryFromStatus, type MetaStatusEvent } from "@/features/whatsapp/status";
import { handleWhatsAppVerification } from "@/features/whatsapp/verify";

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
          id?: string;
          from?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string };
          interactive?: {
            button_reply?: { id?: string; title?: string };
            list_reply?: { id?: string; title?: string };
          };
          context?: { id?: string; from?: string };
        }>;
        statuses?: MetaStatusEvent[];
      };
    }>;
  }>;
}

export async function POST(request: Request) {
  // The signature covers the bytes Meta sent, so the raw body must be verified
  // before it is parsed or handled. An unverified POST could otherwise post
  // requests, close them, or make the bot reply on our WhatsApp account.
  const rawBody = await request.text();

  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
  if (!appSecret) {
    // Fail closed: without the secret there is no way to tell Meta from anyone.
    console.error(
      "[ragatlive] WHATSAPP_APP_SECRET is not set; refusing an unverified webhook POST",
    );
    return NextResponse.json(
      {
        error: "Webhook is not configured.",
        hint: "Set WHATSAPP_APP_SECRET to the app secret from the Meta dashboard.",
      },
      { status: 503 },
    );
  }

  const signature = request.headers.get(SIGNATURE_HEADER);
  if (!verifyMetaSignature(rawBody, signature, appSecret)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let body: MetaWebhookBody;
  try {
    body = JSON.parse(rawBody) as MetaWebhookBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const origin = new URL(request.url).origin;

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const message of change.value?.messages ?? []) {
        const from = message.from;
        if (!from) continue;

        if (!message.id) {
          console.warn("[ragatlive] webhook message without an id skipped");
          continue;
        }

        // Meta retries a delivery until it is acknowledged, and every retry
        // carries the same message id. Claiming the id first means a retry can
        // never post the same request, or send the same reply, twice.
        if (!(await claimWhatsAppMessage(message.id))) {
          console.info(
            `[ragatlive] duplicate WhatsApp delivery ${message.id} ignored`,
          );
          continue;
        }

        // One sender cannot flood the bot (and our outbound quota).
        const allowed = await rateLimit(
          `wa:${from}`,
          LIMITS.whatsappMessagePerSender,
        );
        if (!allowed.allowed) {
          console.warn(`[ragatlive] rate limited WhatsApp sender ${from}`);
          continue;
        }

        // For interactive replies, Meta sends both an id and a title. The id is
        // what we control (e.g. "DONE"), so prefer it; the title is the
        // fallback for older clients that only echo the label.
        const text =
          message.text?.body ??
          message.button?.text ??
          message.interactive?.button_reply?.id ??
          message.interactive?.button_reply?.title ??
          message.interactive?.list_reply?.id ??
          message.interactive?.list_reply?.title;

        // A free phone check: the sender's number is the proof. Answer it here
        // so the token never reaches the request parser or a chat session.
        const verifyToken = text?.match(/^VERIFY\s+([A-Za-z0-9_-]{16,})$/i)?.[1];
        if (verifyToken) {
          try {
            await handleWhatsAppVerification(from, verifyToken);
          } catch (error) {
            console.error("[ragatlive] WhatsApp verification failed", error);
          }
          continue;
        }

        if (!text || message.type === "audio") {
          if (message.type === "audio") {
            // Voice notes are not transcribed (no transcription service). Offer
            // a button-based fallback so the sender can pick a quick action
            // instead of typing, and never create a request from a guess.
            // WhatsApp sends no language code, so pick the language from the
            // sender's phone country code (Nepal => Nepali), default English.
            const isNe = /^\+?977/.test(from.replace(/\s/g, ""));
            const lang: Lang = isNe ? "ne" : "en";
            const t = dictionaries[lang].whatsappVoiceNote;
            const sent = await sendWhatsAppButtons(
              from,
              t.fallbackText,
              [
                { id: "HELP", title: t.buttonHowToPost },
                { id: "STATUS", title: t.buttonMyRequest },
                { id: "BOARD", title: t.buttonLiveBoard },
              ],
            );
            if (!sent) {
              await sendWhatsAppText(from, t.fallbackTextNoButtons);
            }
          }
          continue;
        }

        try {
          const result = await handleIncomingMessage(
            from,
            text,
            origin,
            message.context?.id ?? null,
          );
          const interactive = result.buttons;
          // A reply that carries buttons is sent as an interactive message
          // when Meta accepts it, and as plain text (the same reply) when it
          // does not, so a rejected button message is never dropped.
          for (let index = 0; index < result.replies.length; index++) {
            const reply = result.replies[index];
            const buttons =
              interactive && interactive.replyIndex === index
                ? interactive.buttons
                : null;
            if (buttons) {
              const sent = await sendWhatsAppButtons(from, reply, buttons);
              if (!sent) {
                await sendWhatsAppText(from, reply);
              }
            } else {
              await sendWhatsAppText(from, reply);
            }
          }
        } catch (error) {
          console.error("[ragatlive] webhook handler failed", error);
        }
      }

      // `statuses` callbacks report what happened to messages we sent. They
      // update an existing alert, so nothing is claimed; an id we do not know
      // (a text reply, a message from another app) is simply ignored.
      for (const status of change.value?.statuses ?? []) {
        const update = deliveryFromStatus(status);
        if (!update) continue;

        const applied = await recordWhatsAppDelivery(update);
        if (!applied) continue;

        if (update.status === "failed") {
          // Code and title only: never the recipient, body or message id.
          console.warn(
            `[ragatlive] WhatsApp alert delivery failed${update.error ? ` (${update.error})` : ""}`,
          );
        }
      }
    }
  }

  // Meta requires a fast 200 regardless of downstream failures.
  return NextResponse.json({ received: true });
}
