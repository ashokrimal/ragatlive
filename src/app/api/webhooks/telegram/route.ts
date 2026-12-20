import { NextResponse } from "next/server";
import { claimWhatsAppMessage } from "@/server/db";
import { LIMITS, rateLimit } from "@/server/rate-limit";
import {
  handleTelegramUpdate,
  isTelegramGroupChat,
  type TelegramUpdate,
} from "@/features/telegram/updates";
import {
  TELEGRAM_SECRET_HEADER,
  verifyTelegramSecret,
} from "@/features/telegram/verify";
import { recordWebhookError } from "@/server/metrics";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      error: "Method not allowed.",
      hint: "Telegram delivers updates by POST to this URL; point the bot at it with setWebhook.",
    },
    { status: 405 },
  );
}

/**
 * Telegram webhook.
 *
 * Two things are checked before any update is handled: the `secret_token`
 * header Telegram echoes on every delivery (an unverified POST could otherwise
 * post or close requests), and the `update_id`, because Telegram retries until
 * it gets a 200 and every retry carries the same id.
 */
export async function POST(request: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!secret) {
    // Fail closed: without the secret there is no way to tell Telegram from
    // anyone else who knows the URL.
    console.error(
      "[ragatlive] TELEGRAM_WEBHOOK_SECRET is not set; refusing an unverified webhook POST",
    );
    return NextResponse.json(
      {
        error: "Webhook is not configured.",
        hint: "Set TELEGRAM_WEBHOOK_SECRET and register it with setWebhook.",
      },
      { status: 503 },
    );
  }

  if (!verifyTelegramSecret(request.headers.get(TELEGRAM_SECRET_HEADER), secret)) {
    return NextResponse.json({ error: "Invalid secret." }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = JSON.parse(await request.text()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!Number.isFinite(update.update_id)) {
    return NextResponse.json({ error: "Missing update_id." }, { status: 400 });
  }

  // The deliveries table is keyed by message id, which is exactly what an
  // update id is here: a Telegram retry is a no-op instead of a second post.
  if (!(await claimWhatsAppMessage(`telegram:${update.update_id}`))) {
    console.info(`[ragatlive] duplicate Telegram update ${update.update_id} ignored`);
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const senderId =
    update.message?.from?.id ??
    update.edited_message?.from?.id ??
    update.callback_query?.from?.id;

  if (senderId !== undefined) {
    const allowed = await rateLimit(`tg:${senderId}`, LIMITS.telegramMessagePerSender);
    if (!allowed.allowed) {
      console.warn(`[ragatlive] rate limited Telegram sender ${senderId}`);
      return NextResponse.json({ ok: true, rateLimited: true });
    }
  }

  // Groups get a second limit for the whole chat, so many members cannot
  // together flood the bot.
  const chat =
    update.message?.chat ??
    update.edited_message?.chat ??
    update.callback_query?.message?.chat;
  if (isTelegramGroupChat(chat) && chat) {
    const allowed = await rateLimit(`tggroup:${chat.id}`, LIMITS.telegramGroupPerChat);
    if (!allowed.allowed) {
      console.warn(`[ragatlive] rate limited Telegram group ${chat.id}`);
      return NextResponse.json({ ok: true, rateLimited: true });
    }
  }

  const origin = new URL(request.url).origin;

  try {
    await handleTelegramUpdate(update, origin);
  } catch (error) {
    // A handler failure must not make Telegram retry the update forever.
    recordWebhookError("TELEGRAM", {
      reference: String(update.update_id),
      error: error as Error,
    });
    console.error("[ragatlive] Telegram update handler failed", {
      updateId: update.update_id,
      error: (error as Error).message,
    });
  }

  return NextResponse.json({ ok: true });
}
