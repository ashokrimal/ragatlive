const API = "https://api.telegram.org";

/** Telegram's hard limit is 4096 characters; leave room for the chunk join. */
const MAX_MESSAGE_LENGTH = 4000;

export interface TelegramButton {
  text: string;
  callback_data: string;
}

function botToken(): string {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
}

/**
 * Split a long reply on newlines so it fits Telegram's message limit without
 * cutting a word in half. Short replies come back as a single chunk.
 */
export function chunkMessage(text: string, limit = MAX_MESSAGE_LENGTH): string[] {
  if (text.length <= limit) return [text];

  const chunks: string[] = [];
  let current = "";
  const flush = () => {
    if (current) {
      chunks.push(current);
      current = "";
    }
  };

  for (const raw of text.split("\n")) {
    // A single line longer than the limit (a pasted paragraph) is sliced.
    const pieces =
      raw.length > limit
        ? Array.from({ length: Math.ceil(raw.length / limit) }, (_, index) =>
            raw.slice(index * limit, (index + 1) * limit),
          )
        : [raw];

    for (const line of pieces) {
      if (current && current.length + line.length + 1 > limit) flush();
      current = current ? `${current}\n${line}` : line;
    }
  }

  flush();
  return chunks;
}

async function post(path: string, body: Record<string, unknown>): Promise<boolean> {
  const token = botToken();
  if (!token) return false;
  try {
    const response = await fetch(`${API}/bot${token}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      console.error(
        `[ragatlive] Telegram ${path} failed`,
        response.status,
        await response.text(),
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error(`[ragatlive] Telegram ${path} error`, error);
    return false;
  }
}

/**
 * Send a text reply to a Telegram chat. Buttons (if any) ride on the last
 * chunk as an inline keyboard, so a long reply still ends with the actions.
 */
export async function sendTelegramMessage(
  chatId: number | string,
  body: string,
  buttons?: TelegramButton[][],
): Promise<boolean> {
  if (!botToken()) {
    console.info("[ragatlive] TELEGRAM_BOT_TOKEN missing; reply not sent:", body);
    return false;
  }

  const chunks = chunkMessage(body);
  let ok = true;
  for (let index = 0; index < chunks.length; index++) {
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      text: chunks[index],
      link_preview_options: { is_disabled: false },
    };
    if (buttons && index === chunks.length - 1) {
      payload.reply_markup = { inline_keyboard: buttons };
    }
    ok = (await post("sendMessage", payload)) && ok;
  }
  return ok;
}

/** Stop the spinner on an inline-button tap. Failures are not actionable. */
export async function answerTelegramCallback(
  callbackQueryId: string,
  text?: string,
): Promise<boolean> {
  return post("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
  });
}

/**
 * Point the bot at this deployment. Telegram signs every delivery with the
 * same `secret_token`, which the webhook route checks before trusting a byte.
 */
export async function setTelegramWebhook(
  url: string,
  secret: string,
): Promise<boolean> {
  return post("setWebhook", {
    url,
    secret_token: secret,
    allowed_updates: ["message", "edited_message", "callback_query"],
    drop_pending_updates: true,
  });
}

/** Identity check for setup: proves the token is valid without a webhook. */
export async function getTelegramMe(): Promise<{ ok: boolean; username?: string }> {
  const token = botToken();
  if (!token) return { ok: false };
  try {
    const response = await fetch(`${API}/bot${token}/getMe`);
    if (!response.ok) return { ok: false };
    const body = (await response.json()) as { ok?: boolean; result?: { username?: string } };
    return { ok: Boolean(body.ok), username: body.result?.username };
  } catch {
    return { ok: false };
  }
}
