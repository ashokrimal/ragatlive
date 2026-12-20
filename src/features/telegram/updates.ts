import { getActiveCountryPack } from "@/data/countries";
import { handleIncomingMessage } from "@/features/whatsapp/handlers";
import {
  attachTelegramVerification,
  completeTelegramVerification,
  markPhoneVerifiedFromChannel,
  pendingTelegramVerificationForChat,
  setDonorTelegramId,
} from "@/server/db";
import { normalizePhone } from "@/shared/utils";
import { isLang, type Lang } from "@/shared/i18n";
import {
  answerTelegramCallback,
  sendTelegramContactRequest,
  sendTelegramMessage,
  type TelegramButton,
} from "./client";
import {
  recordCommand,
  recordVerificationComplete,
  sanitizeBotCommand,
} from "@/server/metrics";

const COUNTRY = getActiveCountryPack();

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
  /** Telegram reports the account language, e.g. "ne" or "en". */
  language_code?: string;
}

/**
 * Map a Telegram account language onto a dictionary language. Command
 * tokens like "SCHEDULE SHOW" carry no script to detect from, so a Nepali
 * Telegram account would otherwise always get the English summary.
 */
export function telegramPreferredLang(
  user?: TelegramUser | null,
): Lang | undefined {
  const primary = user?.language_code?.trim().toLowerCase().split("-")[0];
  return primary && isLang(primary) ? primary : undefined;
}

export interface TelegramChat {
  id: number;
  /** Telegram chat type: "private", "group", "supergroup" or "channel". */
  type?: string;
}

export interface TelegramContact {
  phone_number?: string;
  user_id?: number;
  first_name?: string;
}

export interface TelegramMessage {
  message_id?: number;
  from?: TelegramUser;
  chat?: TelegramChat;
  text?: string;
  contact?: TelegramContact;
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
/**
 * Telegram reports group and supergroup chats with a negative id and a
 * `type`. Both signals are checked so a stripped-down update is still recognised.
 */
export function isTelegramGroupChat(
  chat: TelegramChat | undefined | null,
): boolean {
  if (!chat) return false;
  if (chat.type === "group" || chat.type === "supergroup") return true;
  return chat.id < 0;
}

/**
 * Commands a group may use. These only read public information, so the reply
 * cannot expose a phone number, request code or account detail to the group.
 * Everything else (posting a request, registering a donor, linking an account,
 * verification) stays in a private chat.
 */
export const TELEGRAM_GROUP_COMMANDS = [
  "start",
  "help",
  "board",
  "support",
  "contributors",
  "contribute",
  "site",
  "id",
] as const;

/** The lowercase command word of a slash command, or null for free text. */
export function telegramCommandWord(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return null;
  const word = commandText(trimmed).split(/\s+/)[0]?.toLowerCase();
  return word || null;
}

export function isTelegramGroupCommand(raw: string): boolean {
  const word = telegramCommandWord(raw);
  return word !== null && (TELEGRAM_GROUP_COMMANDS as readonly string[]).includes(word);
}

export const TELEGRAM_GROUP_PRIVATE_HINT =
  "For privacy, send this in a private chat with the bot. Only public commands like /help and /board work in groups.";

export function commandText(raw: string): string {
  return raw
    .trim()
    .replace(/^\/([A-Za-z0-9_]+)(?:@\w+)?(?:\s+|$)/, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Metrics key for an incoming Telegram text message.
 *
 * Only known command names (see `KNOWN_BOT_COMMANDS` in the metrics module)
 * are counted under their own name. Ordinary text — a free-form blood
 * request, a phone number, anything a user types first — folds into the
 * fixed `"other"` bucket, so user text can never become a metrics key and
 * the command map stays bounded however varied the input is.
 */
export function telegramMetricCommand(raw: string): string {
  return sanitizeBotCommand(commandText(raw).split(/\s+/)[0] ?? "");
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
  preferredLang?: Lang,
): Promise<void> {
  const result = await handleIncomingMessage(
    telegramSenderId(senderId),
    text,
    origin,
    null,
    "TELEGRAM",
    preferredLang,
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
 * A donor opened a `t.me/<bot>?start=verify_<token>` link. Bind the token to
 * this chat, then ask for their own contact. Nothing is verified until the
 * contact arrives and the number matches the form.
 */
async function beginTelegramVerification(
  chatId: number,
  token: string,
): Promise<void> {
  const linked = await attachTelegramVerification(token, chatId);
  if (!linked) {
    await sendTelegramMessage(
      chatId,
      "This verification link is invalid or has expired. Go back to the donor form and start again.",
    );
    return;
  }
  await sendTelegramContactRequest(
    chatId,
    "Tap the button below to share the phone number you entered on RagatLive. I compare it, then mark the number verified. No code is needed.",
  );
}

async function handleTelegramContact(
  chatId: number,
  senderId: number,
  contact: TelegramContact,
): Promise<void> {
  // A forwarded contact card carries the other person's id. Only the account's
  // own contact proves the number, so anything else is refused.
  if (contact.user_id !== undefined && String(contact.user_id) !== String(senderId)) {
    await sendTelegramMessage(
      chatId,
      "Share your own number with the button in this chat. A forwarded contact cannot verify you.",
    );
    return;
  }

  const phone = normalizePhone(contact.phone_number ?? "");
  if (!phone) {
    await sendTelegramMessage(
      chatId,
      `That number is not a ${COUNTRY.demonym} mobile number. Use the button and share your own +${COUNTRY.phone.callingCode} number.`,
    );
    return;
  }

  const pending = await pendingTelegramVerificationForChat(chatId);
  if (!pending) {
    await sendTelegramMessage(
      chatId,
      "No verification is waiting for this chat. Open the RagatLive donor form and start again.",
    );
    return;
  }

  if (phone !== pending.phone) {
    await sendTelegramMessage(
      chatId,
      `This number is not the number in the form (${pending.phone.slice(0, 3)}…${pending.phone.slice(-3)}). Edit the number in the form, then start again.`,
    );
    return;
  }

  if (!(await completeTelegramVerification(pending.id))) {
    await sendTelegramMessage(
      chatId,
      "This link has expired. Go back to the donor form and start again.",
    );
    return;
  }

  recordVerificationComplete("TELEGRAM");

  await markPhoneVerifiedFromChannel(phone);
  await setDonorTelegramId(phone, String(senderId));
  await sendTelegramMessage(
    chatId,
    "✅ Phone verified. Go back to the RagatLive donor form. Your verified badge and the donor directory are now available.",
  );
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

    // Inline buttons belong to a private request or donor flow. Never act on
    // one in a group, where the result would be public.
    if (isTelegramGroupChat(callback.message?.chat)) return true;

    const chatId = callback.message?.chat?.id;
    const senderId = callback.from?.id;
    const data = callback.data?.trim();
    if (chatId === undefined || senderId === undefined || !data) return false;

    recordCommand("TELEGRAM", sanitizeBotCommand(data));
    await reply(
      chatId,
      senderId,
      data,
      origin,
      telegramPreferredLang(callback.from),
    );
    return true;
  }

  const message = update.message ?? update.edited_message;
  const chatId = message?.chat?.id;
  const senderId = message?.from?.id;
  if (chatId === undefined || senderId === undefined) return false;

  const inGroup = isTelegramGroupChat(message?.chat);

  if (message?.contact) {
    // A shared contact is personal data. Never verify or reply in a group.
    if (inGroup) return false;
    await handleTelegramContact(chatId, senderId, message.contact);
    return true;
  }

  const text = message?.text?.trim();

  // Check this before the shared bot brain: the token is not a chat command.
  const verifyStart = text?.match(/^\/start(?:@\w+)?\s+verify_([A-Za-z0-9_-]{16,})$/);
  if (verifyStart) {
    if (inGroup) {
      await sendTelegramMessage(chatId, TELEGRAM_GROUP_PRIVATE_HINT);
      return true;
    }
    recordCommand("TELEGRAM", "start");
    await beginTelegramVerification(chatId, verifyStart[1]);
    return true;
  }

  // Group privacy mode: ignore ordinary chatter and act only on public
  // commands. Private request/donor/verification flows must run in a direct
  // chat with the bot, so nothing personal is posted to the group.
  if (inGroup) {
    if (!text || telegramCommandWord(text) === null) return false;
    if (!isTelegramGroupCommand(text)) {
      recordCommand("TELEGRAM", telegramMetricCommand(text));
      await sendTelegramMessage(chatId, TELEGRAM_GROUP_PRIVATE_HINT);
      return true;
    }
  }

  const idMatch = text?.match(/^\/id(?:@\w+)?$/i);
  if (idMatch) {
    recordCommand("TELEGRAM", "id");
    await sendTelegramMessage(
      chatId,
      `Your Telegram ID is ${senderId}. Use it when the guide asks for it.`,
    );
    return true;
  }

  if (!text) {
    await sendTelegramMessage(
      chatId,
      "I can only read text messages for now. Try: _O+ 2 units Lumbini Hospital Butwal 98XXXXXXXX_",
    );
    return true;
  }

  recordCommand("TELEGRAM", telegramMetricCommand(text));
  await reply(
    chatId,
    senderId,
    commandText(text),
    origin,
    telegramPreferredLang(message?.from),
  );
  return true;
}
