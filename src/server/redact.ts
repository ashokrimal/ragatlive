/**
 * Redact personal data from text before it is stored in the message log.
 *
 * Bot message bodies stay only for debugging (see RETENTION_DAYS.messageLog).
 * A free-text message often carries a phone number or an email address that
 * the sender typed by hand. The log reader should never see those, so any
 * digit run of 7 or more digits, and any email-looking token, becomes `[redacted]`.
 */

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const DIGIT_RUN_RE = /(?:\+?\d[\d\s.-]{5,}\d)/g;

function digitCount(value: string): number {
  return value.replace(/\D/g, "").length;
}

export function redactLogBody(body: string): string {
  return body
    .replace(EMAIL_RE, "[redacted]")
    .replace(DIGIT_RUN_RE, (match) =>
      digitCount(match) >= 7 ? "[redacted]" : match,
    );
}
