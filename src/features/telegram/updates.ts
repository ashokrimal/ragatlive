import { handleIncomingMessage } from "@/features/whatsapp/handlers";
import {
  answerTelegramCallback,
  sendTelegramMessage,
  type TelegramButton,
} from "./client";

/**
 * Telegram transport for the RagatLive bot.
 *
 * The bot's brain is transport-agnostic: `handleIncomingMessage` parses the
 * text, keeps the session and returns the replies (plus optional buttons).
 * This module only maps a Telegram update onto it and sends the replies back,
 * so the web and Telegram can never answer the same message differently.
 */

export interface TelegramUser {
  id: number;
  first_name?: string;
  username?: string;
}

export interface TelegramChat {
  id: number;
}

export interface TelegramMessage {
  message_id?: number;
  from?: TelegramUser;
  chat?: TelegramChat;
  text?: string;
}

export interface TelegramCallbackQuery {
  id: string;
  from?: TelegramUser;
  data?: string;
  message?: { chat?: TelegramChat; message_id?: number };
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

/**
 * Telegram ids are namespaced so they can never be mistaken for a phone
 * number: a request posted from Telegram stores `tg:<id>` as its requester,
 * while the contact number still has to be typed into the message.
 */
export function telegramSenderId(userId: number): string {
  return `tg:${userId}`;
}

/**
 * `/start`, `/help@RagatLiveBot` and `/done` become the plain words the parser
 * already understands (`start`, `help`, `done`), so the same commands work on
 * both channels.
 */
export function commandText(raw: string): string {
  return raw
    .trim()
    .replace(/^\/([A-Za-z0-9_]+)(?:@\w+)?(?:\s+|$)/, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

function inlineKeyboard(
  buttons: Array<{ id: string; title: string }> | undefined,
): TelegramButton[][] | undefined {
  if (!buttons || buttons.length === 0) return undefined;
  return [buttons.map((button) => ({ text: button.title, callback_data: button.id }))];
}

async function reply(
  chatId: number,
  senderId: number,
  text: string,
  origin: string,
): Promise<void> {
  const result = await handleIncomingMessage(
    telegramSenderId(senderId),
    text,
    origin,
    null,
  );

  for (let index = 0; index < result.replies.length; index++) {
    const buttons =
      result.buttons && result.buttons.replyIndex === index
        ? result.buttons.buttons
        : undefined;
    await sendTelegramMessage(chatId, result.replies[index], inlineKeyboard(buttons));
  }
}

/**
 * Handle one update. Returns false for updates the bot does not answer
 * (stickers, photos, joins), so the route can acknowledge them quietly.
 */
export async function handleTelegramUpdate(
  update: TelegramUpdate,
  origin: string,
): Promise<boolean> {
  const callback = update.callback_query;
  if (callback) {
    // Stop the button's spinner first: Telegram shows it until this is called.
    await answerTelegramCallback(callback.id);

    const chatId = callback.message?.chat?.id;
    const senderId = callback.from?.id;
    const data = callback.data?.trim();
    if (chatId === undefined || senderId === undefined || !data) return false;

    await reply(chatId, senderId, data, origin);
    return true;
  }

  const message = update.message ?? update.edited_message;
  const chatId = message?.chat?.id;
  const senderId = message?.from?.id;
  if (chatId === undefined || senderId === undefined) return false;

  const text = message?.text?.trim();
  if (!text) {
    await sendTelegramMessage(
      chatId,
      "I can only read text messages for now. Try: _O+ 2 units Lumbini Hospital Butwal 98XXXXXXXX_",
    );
    return true;
  }

  await reply(chatId, senderId, commandText(text), origin);
  return true;
}
