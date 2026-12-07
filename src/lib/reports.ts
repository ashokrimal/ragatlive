/** Shared abuse-report vocabulary and policy. */

export const ABUSE_REASONS = [
  "FAKE_REQUEST",
  "WRONG_NUMBER",
  "DUPLICATE",
  "HARASSMENT",
  "OTHER",
] as const;

export type AbuseReason = (typeof ABUSE_REASONS)[number];

/** Three distinct reporters are enough to hide a request pending review. */
export const AUTO_TAKEDOWN_REPORTS = 3;

/**
 * Who is reporting. One person is one number, or one address if they stay
 * anonymous, so the same person always produces the same key: reporting the
 * same request again can never add up to a takedown.
 */
export function reporterKey(phone: string | null, ip: string): string {
  return phone ? `phone:${phone}` : `ip:${ip}`;
}

/** Distinct reporters — not raw report rows — decide when a request is hidden. */
export function shouldAutoTakedown(distinctReporters: number): boolean {
  return distinctReporters >= AUTO_TAKEDOWN_REPORTS;
}
