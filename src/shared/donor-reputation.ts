import type { Donor } from "./types";

/**
 * Pure helpers for donor reputation tracking (issue #77).
 *
 * A donor's reliability signal is derived from the outcomes of their offers:
 * offers that ended in a fulfilled request raise it, offers on requests that
 * expired or were cancelled lower it, and donating inside the 90-day cooldown
 * lowers it further. The score is a smoothed ratio in [0, 1] so a donor with
 * no history stays neutral instead of being treated as unreliable.
 */

export interface DonorOutcomeCounts {
  offerCount?: number | null;
  fulfillmentCount?: number | null;
  noShowCount?: number | null;
  cooldownViolationCount?: number | null;
  helpfulCount?: number | null;
  lastNoShowAt?: string | null;
  /** Donor blood group, used to scope reputation for rare types. */
  bloodGroup?: string | null;
  /** Reference time for decay. Defaults to now. */
  now?: number;
}

const RARE_BLOOD_GROUPS = new Set(["A-", "B-", "AB-", "O-"]);

export function isRareBloodGroup(bloodGroup: string | null | undefined): boolean {
  return !!bloodGroup && RARE_BLOOD_GROUPS.has(bloodGroup);
}

function donorOutcomeCounts(donor: DonorOutcomeCounts): {
  offers: number;
  fulfillments: number;
  noShows: number;
  cooldownViolations: number;
  rare: boolean;
} {
  return {
    offers: Math.max(0, donor.offerCount ?? 0),
    fulfillments: Math.max(0, donor.fulfillmentCount ?? 0),
    noShows: Math.max(0, donor.noShowCount ?? 0),
    cooldownViolations: Math.max(0, donor.cooldownViolationCount ?? 0),
    rare: isRareBloodGroup(donor.bloodGroup),
  };
}

/**
 * Smoothed reliability score. Neutral (0.5) with no history; approaches 1 as
 * offers are fulfilled and 0 as they are missed. Cooldown violations apply a
 * small penalty each.
 */
export function donorReliabilityScore(donor: DonorOutcomeCounts): number {
  const { offers, fulfillments, noShows, cooldownViolations, rare } =
    donorOutcomeCounts(donor);
  const now = donor.now ?? Date.now();
  // Recent problems matter more than old ones: a donor who has not missed
  // recently should not carry an old no-show forever.
  const noShowWeight = recencyWeight(donor.lastNoShowAt, now, 90);
  const effectiveNoShows = noShows * noShowWeight;
  const total = offers + effectiveNoShows;
  // Rare blood groups get stronger smoothing so a single miss does not
  // dominate a donor's standing.
  const prior = rare ? 2 : 1;
  const smoothing = rare ? 4 : 2;
  const base = (fulfillments + prior) / (total + smoothing);
  const penalty = cooldownViolations * 0.05;
  const helpfulBonus = Math.min(Math.max(0, donor.helpfulCount ?? 0), 10) * 0.02;
  const score = base + helpfulBonus - penalty;
  if (score < 0) return 0;
  if (score > 1) return 1;
  return score;
}

function recencyWeight(
  timestamp: string | null | undefined,
  now: number,
  halfLifeDays: number,
): number {
  if (!timestamp) return 1;
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time)) return 1;
  const days = (now - time) / 86_400_000;
  if (days <= 0) return 1;
  return Math.pow(0.5, days / halfLifeDays);
}

/** Human-readable tier for operator and requester-facing aggregate signals. */
export function donorReliabilityTier(
  donor: DonorOutcomeCounts,
): "new" | "reliable" | "watch" {
  const { offers, noShows, rare } = donorOutcomeCounts(donor);
  const minHistory = rare ? 5 : 3;
  if (offers + noShows < minHistory) return "new";
  const score = donorReliabilityScore(donor);
  if (score >= 0.7) return "reliable";
  if (score < 0.4) return "watch";
  return "new";
}

