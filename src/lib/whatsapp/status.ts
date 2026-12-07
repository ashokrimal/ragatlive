/**
 * WhatsApp `statuses` callbacks, turned into an update for one donor alert.
 *
 * Meta retries these callbacks and may deliver them out of order, so the event
 * time travels with the status and the database keeps only the newest one.
 *
 * `recipient_id` is a phone number and `errors[].message` can echo it, so
 * neither is read here: the alert row is found by the message id, which is
 * already the only link we need. Nothing in this module logs a body or a number.
 */

export interface MetaStatusEvent {
  /** The outbound message id (`wamid...`), the same id the send returned. */
  id?: string;
  status?: string;
  /** Seconds since the epoch, as Meta sends it. */
  timestamp?: string;
  errors?: Array<{
    code?: number;
    title?: string;
    /** Present from Meta and deliberately ignored: it can echo the recipient. */
    message?: string;
  }>;
}

export interface DeliveryUpdate {
  messageId: string;
  status: string;
  /** Meta's error code and title, e.g. "131026 Message undeliverable". */
  error: string | null;
  occurredAt: string;
}

export function deliveryFromStatus(
  event: MetaStatusEvent,
  now = Date.now(),
): DeliveryUpdate | null {
  const messageId = event.id?.trim();
  const status = event.status?.trim().toLowerCase();
  if (!messageId || !status) return null;

  const seconds = Number(event.timestamp);
  const occurredAt =
    Number.isFinite(seconds) && seconds > 0
      ? new Date(seconds * 1000).toISOString()
      : new Date(now).toISOString();

  const failure = event.errors?.[0];
  const error = failure
    ? [failure.code, failure.title]
        .filter((part) => part !== undefined && part !== "")
        .join(" ")
        .slice(0, 160)
    : "";

  return { messageId, status, error: error || null, occurredAt };
}
