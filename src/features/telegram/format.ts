/**
 * The bot's replies are written once, in WhatsApp's marker syntax (`*bold*`,
 * `_italic_`), so WhatsApp keeps its formatting. Telegram has no such mode by
 * default: without `parse_mode` it renders those markers literally. This module
 * turns the same text into Telegram-safe HTML, and can strip the markers for
 * the plain-text fallback if Telegram ever rejects the HTML.
 */

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/**
 * Convert WhatsApp markers to `<b>` / `<i>` and escape everything else.
 *
 * A marker only opens a span when the next character is not whitespace (so
 * `2 * 3` stays literal, and so does an underscore inside a word like
 * `some_name`), and only closes when it follows a non-space character. Unclosed
 * spans are closed at the end, so the result is always well-formed HTML —
 * Telegram rejects the whole message otherwise.
 */
export function toTelegramHtml(text: string): string {
  const out: string[] = [];
  const stack: Array<"b" | "i"> = [];

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    const tag = char === "*" ? "b" : char === "_" ? "i" : null;

    if (tag) {
      const previous = text[index - 1];
      const next = text[index + 1];

      // Close: matching span is open and the marker follows real content.
      if (stack.at(-1) === tag && previous !== undefined && !/\s/.test(previous)) {
        stack.pop();
        out.push(`</${tag}>`);
        continue;
      }

      // Open: content follows immediately, and `_` is not inside a word.
      const wordBefore = previous !== undefined && /[\w]/.test(previous);
      if (
        next !== undefined &&
        !/\s/.test(next) &&
        !(tag === "i" && wordBefore)
      ) {
        stack.push(tag);
        out.push(`<${tag}>`);
        continue;
      }
    }

    out.push(escapeHtml(char));
  }

  // Any span left open is closed so Telegram can parse the message.
  while (stack.length > 0) {
    out.push(`</${stack.pop()}>`);
  }

  return out.join("");
}

/** Remove the markers entirely: the fallback when HTML cannot be sent. */
export function stripWhatsAppMarkers(text: string): string {
  return text
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/(?<![\w])_([^_\n]+)_(?![\w])/g, "$1");
}
