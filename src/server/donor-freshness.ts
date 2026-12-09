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
