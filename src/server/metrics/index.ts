/**
 * Bot metrics.
 *
 * Aggregate, anonymous counters for bot usage: command invocations and
 * verification completions per channel, plus a bounded ring of recent webhook
 * errors so failures cannot stay silent. No phone number, user id, message
 * body or other personal data is stored here.
 */

export type BotChannel = "TELEGRAM" | "DISCORD";

export interface BotWebhookError {
  channel: BotChannel;
  at: string;
  /** update_id (Telegram) or interaction_id (Discord), when available. */
  reference: string | null;
  /** The command being handled, when known. */
  command: string | null;
  error: string;
}

export interface BotMetrics {
  commands: Record<BotChannel, Record<string, number>>;
  verifications: Record<BotChannel, number>;
  recentErrors: BotWebhookError[];
}

const MAX_ERRORS = 50;

const state: {
  commands: Record<BotChannel, Record<string, number>>;
  verifications: Record<BotChannel, number>;
  errors: BotWebhookError[];
} = {
  commands: { TELEGRAM: {}, DISCORD: {} },
  verifications: { TELEGRAM: 0, DISCORD: 0 },
  errors: [],
};

/** Count one bot command invocation for a channel. */
export function recordCommand(channel: BotChannel, command: string): void {
  const byCommand = state.commands[channel];
  byCommand[command] = (byCommand[command] ?? 0) + 1;
}

/** Count one completed donor verification for a channel. */
export function recordVerificationComplete(channel: BotChannel): void {
  state.verifications[channel] += 1;
}

/** Record a webhook handler failure with enough context to debug it. */
export function recordWebhookError(
  channel: BotChannel,
  input: {
    reference?: string | null;
    command?: string | null;
    error: Error | string;
  },
): void {
  const error =
    input.error instanceof Error ? input.error : new Error(String(input.error));
  state.errors.push({
    channel,
    at: new Date().toISOString(),
    reference: input.reference ?? null,
    command: input.command ?? null,
    error: error.message,
  });
  while (state.errors.length > MAX_ERRORS) {
    state.errors.shift();
  }
}

/** Snapshot of all bot metrics (deep copy, safe to expose over HTTP). */
export function getBotMetrics(): BotMetrics {
  return {
    commands: JSON.parse(JSON.stringify(state.commands)),
    verifications: { ...state.verifications },
    recentErrors: state.errors.slice(),
  };
}

/** Reset all counters. Used by tests; also safe to call from a dev endpoint. */
export function clearBotMetrics(): void {
  state.commands = { TELEGRAM: {}, DISCORD: {} };
  state.verifications = { TELEGRAM: 0, DISCORD: 0 };
  state.errors = [];
}
