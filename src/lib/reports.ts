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
