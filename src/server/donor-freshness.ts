/**
 * Donor freshness.
 *
 * A donor record that was never confirmed again can point at a dead number.
 * After 180 days without confirmation the donor stops receiving alerts; after
 * a year the sweep switches availability off so the directory and counts stay
 * honest. Any of these actions confirms the donor again:
 *
 * - registering or updating the donor record;
 * - sending AVAILABLE to the bot;
 * - reporting a donation with DONATED.
 */
export const DONOR_FRESHNESS = {
  /** Stop alerting a donor after this many days without confirmation. */
  alertAfterDays: 180,
  /** Switch the donor off after this many days without confirmation. */
  deactivateAfterDays: 365,
} as const;

export function isStaleDonor(
  lastConfirmedAt: string | null | undefined,
  now: number = Date.now(),
  days: number = DONOR_FRESHNESS.alertAfterDays,
): boolean {
  if (!lastConfirmedAt) return false;
  const time = Date.parse(lastConfirmedAt);
  if (!Number.isFinite(time)) return false;
  return time < now - days * 86_400_000;
}

/**
 * Re-engagement reminders: a donor who has not confirmed for a long time and
 * is past the 90-day cooldown gets one reminder. Quiet hours, paused alerts,
 * cooldown and a repeat cap keep the reminder from becoming spam.
 */
export const DONOR_REENGAGEMENT = {
  /** Wait this many days after the last confirmation before a reminder. */
  afterDays: 60,
  /** Never remind a donor who is still inside the donation cooldown. */
  cooldownDays: 90,
  /** Minimum days between two re-engagement reminders. */
  repeatAfterDays: 90,
} as const;

export function isQuietHour(
  start: number | null | undefined,
  end: number | null | undefined,
  now: Date,
): boolean {
  if (start === null || start === undefined || end === null || end === undefined) {
    return false;
  }
  const hour = now.getUTCHours();
  if (start < end) return hour >= start && hour < end;
  if (start > end) return hour >= start || hour < end;
  return false;
}

export interface ReengagementEligibilityDonor {
  isAvailable: boolean;
  alertsPaused?: boolean;
  lastConfirmedAt?: string | null;
  lastDonatedAt?: string | null;
  reengagementSentAt?: string | null;
  quietHoursStart?: number | null;
  quietHoursEnd?: number | null;
  createdAt: string;
}

export function isDueForReengagement(
  donor: ReengagementEligibilityDonor,
  now: number = Date.now(),
): boolean {
  if (!donor.isAvailable || donor.alertsPaused) return false;
  if (
    isQuietHour(donor.quietHoursStart, donor.quietHoursEnd, new Date(now))
  ) {
    return false;
  }
  if (donor.lastDonatedAt) {
    const donated = Date.parse(donor.lastDonatedAt);
    if (
      Number.isFinite(donated) &&
      donated > now - DONOR_REENGAGEMENT.cooldownDays * 86_400_000
    ) {
      return false;
    }
  }
  if (donor.reengagementSentAt) {
    const sent = Date.parse(donor.reengagementSentAt);
    if (
      Number.isFinite(sent) &&
      sent > now - DONOR_REENGAGEMENT.repeatAfterDays * 86_400_000
    ) {
      return false;
    }
  }
  const confirmed = Date.parse(donor.lastConfirmedAt ?? donor.createdAt);
  if (!Number.isFinite(confirmed)) return false;
  if (isStaleDonor(donor.lastConfirmedAt ?? donor.createdAt, now)) return false;
  return now - confirmed >= DONOR_REENGAGEMENT.afterDays * 86_400_000;
}
