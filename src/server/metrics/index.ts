/**
 * Bot metrics.
 *
 * Aggregate, anonymous counters for bot usage: command invocations and
 * verification completions per channel, plus a bounded ring of recent webhook
 * errors so failures cannot stay silent. No phone number, user id, message
 * body or other personal data is stored here.
 *
 * Privacy guards (defense in depth, also at the call sites):
 * - Command keys come only from {@link KNOWN_BOT_COMMANDS}. Anything else
 *   (free text, a phone number, an unknown callback) folds into the single
 *   `"other"` bucket, so a user-controlled string can never become a key and
 *   the number of keys per channel stays bounded.
 * - Webhook errors store only a sanitised error *name* (e.g. `"TypeError"`),
 *   never `error.message`. A message can contain a phone number, user text
 *   or a SQL value, so string errors store the fixed label `"Error"`.
 */

export type BotChannel = "TELEGRAM" | "DISCORD" | "WHATSAPP";

export interface BotWebhookError {
  channel: BotChannel;
  at: string;
  /** update_id (Telegram) or interaction_id (Discord), when available. */
  reference: string | null;
  /** The command being handled, when known. */
  command: string | null;
  /** Sanitised error name only — never the error message. */
  error: string;
}

export interface BotMetrics {
  commands: Record<BotChannel, Record<string, number>>;
  verifications: Record<BotChannel, number>;
  recentErrors: BotWebhookError[];
}

const MAX_ERRORS = 50;

/** Hard cap on distinct command keys per channel. */
const MAX_COMMAND_KEYS_PER_CHANNEL = 64;

/** Bucket for unknown / free-text input. Its name is fixed, never user text. */
export const UNKNOWN_COMMAND_BUCKET = "other";

/**
 * Command names the bots actually understand, lower-cased. This is the union
 * of the Discord slash commands (`DISCORD_COMMANDS`), the Telegram slash
 * commands, the shared bot-brain keywords (HELP text / `handlers.ts`) and the
 * button callback ids (`DONE`, `CANCEL`, donor-offer replies). Anything not
 * listed here is counted under {@link UNKNOWN_COMMAND_BUCKET} instead of
 * being stored verbatim.
 */
export const KNOWN_BOT_COMMANDS: ReadonlySet<string> = new Set([
  "start",
  "help",
  "done",
  "status",
  "need",
  "donor",
  "link",
  "available",
  "pause",
  "donated",
  "public",
  "platform",
  "cancel",
  "cancelled",
  "register",
  "relay",
  "yes",
  "no",
  "resume",
  "unavailable",
  "ready",
  "stop",
  "district",
  "districts",
  "group",
  "groups",
  "channel",
  "alert",
  "alerts",
  "hi",
  "hello",
  "hey",
  "namaste",
  "donate",
  "decline",
  "found",
  "fulfilled",
  "complete",
  "completed",
  "closed",
  "i_can_donate",
  "can_donate",
  "yes_donate",
  "not_now",
  UNKNOWN_COMMAND_BUCKET,
]);

/**
 * Map any raw command-ish string to a safe metrics key: the first token,
 * lower-cased, with a leading `/command@Bot` normalised away — but only when
 * that token is a known command. Unknown input (free text, a phone number,
 * a donor code, ...) returns the fixed `"other"` bucket.
 */
export function sanitizeBotCommand(
  command: string | null | undefined,
): string {
  if (!command) return UNKNOWN_COMMAND_BUCKET;
  const first =
    command
      .trim()
      .toLowerCase()
      .replace(/^\//, "")
      .split(/\s+/)[0]
      ?.split("@")[0] ?? "";
  return KNOWN_BOT_COMMANDS.has(first) ? first : UNKNOWN_COMMAND_BUCKET;
}

/** Known command or `null`, for error records where a bucket would mislead. */
function safeErrorCommand(command: string | null | undefined): string | null {
  if (!command) return null;
  const first =
    command
      .trim()
      .toLowerCase()
      .replace(/^\//, "")
      .split(/\s+/)[0]
      ?.split("@")[0] ?? "";
  return KNOWN_BOT_COMMANDS.has(first) && first !== UNKNOWN_COMMAND_BUCKET
    ? first
    : null;
}

/**
 * Error label safe to store: a simple class-like name for `Error` instances,
 * otherwise the fixed `"Error"`. The message is deliberately never used.
 */
export function safeErrorName(error: Error | string): string {
  if (!(error instanceof Error)) return "Error";
  const name = error.name?.trim() ?? "";
  return /^[A-Za-z][A-Za-z0-9_]{0,49}$/.test(name) ? name : "Error";
}

/** Telegram update ids / Discord interaction ids are short opaque tokens. */
function safeReference(reference: string | null | undefined): string | null {
  const value = reference?.trim() ?? "";
  return /^[A-Za-z0-9:_-]{1,64}$/.test(value) ? value : null;
}

const state: {
  commands: Record<BotChannel, Record<string, number>>;
  verifications: Record<BotChannel, number>;
  errors: BotWebhookError[];
} = {
  commands: { TELEGRAM: {}, DISCORD: {}, WHATSAPP: {} },
  verifications: { TELEGRAM: 0, DISCORD: 0, WHATSAPP: 0 },
  errors: [],
};

/** Count one bot command invocation for a channel. */
export function recordCommand(channel: BotChannel, command: string): void {
  let key = sanitizeBotCommand(command);
  const byCommand = state.commands[channel];
  // Belt and braces on top of the allowlist: never grow past the cap.
  if (
    !Object.prototype.hasOwnProperty.call(byCommand, key) &&
    key !== UNKNOWN_COMMAND_BUCKET &&
    Object.keys(byCommand).length >= MAX_COMMAND_KEYS_PER_CHANNEL
  ) {
    key = UNKNOWN_COMMAND_BUCKET;
  }
  byCommand[key] = (byCommand[key] ?? 0) + 1;
}

/** Count one completed donor verification for a channel. */
export function recordVerificationComplete(channel: BotChannel): void {
  state.verifications[channel] += 1;
}

/**
 * Record a webhook handler failure with enough context to debug it.
 *
 * Only the sanitised error name is stored — never `error.message`, which can
 * embed a phone number, user text or a SQL value. `reference` and `command`
 * are likewise reduced to safe tokens (or `null`).
 */
export function recordWebhookError(
  channel: BotChannel,
  input: {
    reference?: string | null;
    command?: string | null;
    error: Error | string;
  },
): void {
  state.errors.push({
    channel,
    at: new Date().toISOString(),
    reference: safeReference(input.reference),
    command: safeErrorCommand(input.command),
    error: safeErrorName(input.error),
  });
  while (state.errors.length > MAX_ERRORS) {
    state.errors.shift();
  }
}

/**
 * Snapshot of all bot metrics (deep copy). Entries contain only redacted
 * labels, but the detailed breakdown is still treated as operator-only data:
 * the public health endpoint exposes aggregates, not this snapshot.
 */
export function getBotMetrics(): BotMetrics {
  return {
    commands: JSON.parse(JSON.stringify(state.commands)),
    verifications: { ...state.verifications },
    recentErrors: state.errors.slice(),
  };
}

/** Reset all counters. Used by tests; also safe to call from a dev endpoint. */
export function clearBotMetrics(): void {
  state.commands = { TELEGRAM: {}, DISCORD: {}, WHATSAPP: {} };
  state.verifications = { TELEGRAM: 0, DISCORD: 0, WHATSAPP: 0 };
  state.errors = [];
}
