/**
 * Supporters of RagatLive.
 *
 * People who have contributed money to fund the project. The list is built from
 * approved payment reports in the database (see
 * `src/server/db/repositories/sponsors.ts`), not edited by hand. A supporter
 * appears here only if they chose to be listed publicly when they reported.
 *
 * Tiers reflect the donation band, not a public ranking — every amount helps
 * keep the servers, SMS/WhatsApp costs and domain running.
 */

export type SupporterTier = "seed" | "friend" | "patron" | "champion";

export interface Supporter {
  /** Public name or handle the donor consented to. */
  name: string;
  /** Optional link (GitHub, website, etc.) the donor provided. */
  url?: string;
  /** Donation band. */
  tier: SupporterTier;
  /** Short message from the donor (optional). */
  message?: string;
  /** ISO date (YYYY-MM-DD) of the contribution. */
  date: string;
}

// Badge text lives in the locale files (`support.tierSeed` and so on).
export const SUPPORTER_TIERS: Record<SupporterTier, { color: string }> = {
  seed: { color: "border border-line bg-paper text-ink-soft" },
  friend: { color: "bg-blue-50 text-blue-800" },
  patron: { color: "bg-amber-50 text-urgent" },
  champion: { color: "bg-blood-soft text-blood" },
};

/** Sort rank for tiers (higher = more prominent). */
export const TIER_RANK: Record<SupporterTier, number> = {
  seed: 0,
  friend: 1,
  patron: 2,
  champion: 3,
};

/**
 * Lowest rupee amount that reaches each tier, highest band first. A donor who
 * gives no amount, or a smaller gift, gets the seed badge.
 */
export const TIER_MINIMUMS: { tier: SupporterTier; min: number }[] = [
  { tier: "champion", min: 5000 },
  { tier: "patron", min: 2000 },
  { tier: "friend", min: 500 },
];

/** Pick the badge for an amount a donor reported. No amount means seed. */
export function tierForAmount(amount: number | null | undefined): SupporterTier {
  const value = amount ?? 0;
  for (const band of TIER_MINIMUMS) {
    if (value >= band.min) return band.tier;
  }
  return "seed";
}
