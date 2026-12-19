import { isEligibleToDonate } from "./blood-logic";
import type { Donor } from "./types";

/**
 * Donor eligibility screening (issue #70).
 *
 * A donor may only be alerted when they are likely able to donate safely.
 * The 90-day cooldown is already enforced by `isEligibleToDonate`; this module
 * adds the self-reported screening fields (age, weight, health) and a recent
 * confirmation that the donor still meets them.
 */

export const DONOR_ELIGIBILITY = {
  minAge: 18,
  maxAge: 65,
  minWeightKg: 50,
  /** A confirmation older than this must be refreshed. */
  confirmationDays: 90,
} as const;

export interface EligibilityDonor {
  isAvailable: boolean;
  lastDonatedAt: string | null;
  age?: number | null;
  weightKg?: number | null;
  healthOk?: boolean | null;
  eligibilityConfirmedAt?: string | null;
}

export function donorEligibilityReasons(
  donor: EligibilityDonor,
  now: number = Date.now(),
): string[] {
  const reasons: string[] = [];
  if (!donor.isAvailable) reasons.push("unavailable");
  if (!isEligibleToDonate(donor.lastDonatedAt, now)) reasons.push("cooldown");
  if (donor.age != null) {
    if (donor.age < DONOR_ELIGIBILITY.minAge) reasons.push("too_young");
    if (donor.age > DONOR_ELIGIBILITY.maxAge) reasons.push("too_old");
  }
  if (donor.weightKg != null && donor.weightKg < DONOR_ELIGIBILITY.minWeightKg) {
    reasons.push("underweight");
  }
  if (donor.healthOk === false) reasons.push("health");
  if (donor.eligibilityConfirmedAt) {
    const confirmed = Date.parse(donor.eligibilityConfirmedAt);
    if (
      !Number.isFinite(confirmed) ||
      confirmed < now - DONOR_ELIGIBILITY.confirmationDays * 86_400_000
    ) {
      reasons.push("stale_confirmation");
    }
  }
  return reasons;
}

export function isEligibleDonor(
  donor: EligibilityDonor,
  now: number = Date.now(),
): boolean {
  return donorEligibilityReasons(donor, now).length === 0;
}

export function toEligibilityDonor(donor: Donor): EligibilityDonor {
  return {
    isAvailable: donor.isAvailable,
    lastDonatedAt: donor.lastDonatedAt,
    age: donor.age,
    weightKg: donor.weightKg,
    healthOk: donor.healthOk,
    eligibilityConfirmedAt: donor.eligibilityConfirmedAt,
  };
}