import { BLOOD_GROUPS, type BloodGroup } from "@/shared/types";

/**
 * Recipient → donor groups whose red cells are compatible.
 * O- is the universal donor, AB+ the universal recipient.
 */
export const COMPATIBLE_DONORS: Record<BloodGroup, BloodGroup[]> = {
  "A+": ["A+", "A-", "O+", "O-"],
  "A-": ["A-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  "AB-": ["AB-", "A-", "B-", "O-"],
  "O+": ["O+", "O-"],
  "O-": ["O-"],
};

export const DONATION_COOLDOWN_DAYS = 90;

/** Groups the recipient can receive from, in clinical priority order. */
export function compatibleDonorGroups(recipient: BloodGroup): BloodGroup[] {
  return COMPATIBLE_DONORS[recipient] ?? [];
}

export function canDonateTo(donor: BloodGroup, recipient: BloodGroup): boolean {
  return compatibleDonorGroups(recipient).includes(donor);
}

/** Recipient groups this donor can help. The reverse of COMPATIBLE_DONORS. */
export function compatibleRecipientGroups(donor: BloodGroup): BloodGroup[] {
  return BLOOD_GROUPS.filter((recipient) => canDonateTo(donor, recipient));
}

export function daysSince(iso: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  const diff = now - new Date(iso).getTime();
  if (Number.isNaN(diff)) return null;
  return Math.floor(diff / 86_400_000);
}

/** A donor is eligible again only after 90 days. */
export function isEligibleToDonate(lastDonatedAt: string | null, now = Date.now()): boolean {
  const days = daysSince(lastDonatedAt, now);
  if (days === null) return true;
  return days >= DONATION_COOLDOWN_DAYS;
}

export function daysUntilEligible(lastDonatedAt: string | null, now = Date.now()): number {
  const days = daysSince(lastDonatedAt, now);
  if (days === null) return 0;
  return Math.max(0, DONATION_COOLDOWN_DAYS - days);
}
