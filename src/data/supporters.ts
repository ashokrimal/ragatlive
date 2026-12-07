/**
 * Supporters of RagatLive.
 *
 * People who have contributed money to fund the project. A supporter appears
 * here only if they chose to be listed publicly when donating. Keep this list
 * sorted by date (newest first) and never include a name without consent.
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

export const SUPPORTER_TIERS: Record<
  SupporterTier,
  { label: string; color: string }
> = {
  seed: { label: "Seed", color: "border border-line bg-paper text-ink-soft" },
  friend: { label: "Friend", color: "bg-blue-50 text-blue-800" },
  patron: { label: "Patron", color: "bg-amber-50 text-urgent" },
  champion: { label: "Champion", color: "bg-blood-soft text-blood" },
};

/** Sort rank for tiers (higher = more prominent). */
export const TIER_RANK: Record<SupporterTier, number> = {
  seed: 0,
  friend: 1,
  patron: 2,
  champion: 3,
};

export const SUPPORTERS: Supporter[] = [
  // Add entries as donations are confirmed. Example:
  // { name: "Ashok Rimal", url: "https://github.com/ashokrimal", tier: "champion", message: "For Nepal.", date: "2026-12-07" },
];
