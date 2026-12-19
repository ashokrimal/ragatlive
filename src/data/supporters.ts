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

export interface TierBand {
  tier: SupporterTier;
  /** Lowest amount in the band. Seed starts at 0 and also covers no amount. */
  min: number;
  /** Highest amount in the band, or null for the top band. */
  max: number | null;
}

/**
 * The amount band for each tier, lowest first, for the explanation on
 * /support. Built from `TIER_MINIMUMS`, so the text on the page always matches
 * the rule in `tierForAmount`.
 */
export const TIER_BANDS: TierBand[] = (() => {
  const ascending = [...TIER_MINIMUMS].sort((a, b) => a.min - b.min);
  return [
    { tier: "seed" as const, min: 0, max: ascending[0].min - 1 },
    ...ascending.map((band, index) => ({
      tier: band.tier,
      min: band.min,
      max: index + 1 < ascending.length ? ascending[index + 1].min - 1 : null,
    })),
  ];
})();

/** A business that sponsors the project and appears on the supporters wall. */
export interface BusinessSponsor {
  /** Public business name. */
  name: string;
  /** Optional logo image path under /public. */
  logoSrc?: string;
  /** Optional public link. */
  url?: string;
  /** Short line shown beside the logo. */
  line?: string;
}

/** Business sponsors approved for the supporters wall. Empty until one signs up. */
export const BUSINESS_SPONSORS: BusinessSponsor[] = [];

/** Pick the badge for an amount a donor reported. No amount means seed. */
export function tierForAmount(amount: number | null | undefined): SupporterTier {
  const value = amount ?? 0;
  for (const band of TIER_MINIMUMS) {
    if (value >= band.min) return band.tier;
  }
  return "seed";
}
