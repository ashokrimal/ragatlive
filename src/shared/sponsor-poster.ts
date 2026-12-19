export const SPONSOR_POSTER_SIZES = ["A4", "A5"] as const;
export type SponsorPosterSize = (typeof SPONSOR_POSTER_SIZES)[number];

export const SPONSOR_POSTER_LANGS = ["both", "en", "ne"] as const;
export type SponsorPosterLang = (typeof SPONSOR_POSTER_LANGS)[number];

export function resolveSponsorPosterSize(
  value: string | undefined,
): SponsorPosterSize {
  return SPONSOR_POSTER_SIZES.includes(value as SponsorPosterSize)
    ? (value as SponsorPosterSize)
    : "A4";
}

export function resolveSponsorPosterLang(
  value: string | undefined,
): SponsorPosterLang {
  return SPONSOR_POSTER_LANGS.includes(value as SponsorPosterLang)
    ? (value as SponsorPosterLang)
    : "both";
}

/** The browser print dialog reads the paper size and margin from this rule. */
export function sponsorPosterPageRule(size: SponsorPosterSize): string {
  const margin = size === "A5" ? "5mm" : "10mm";
  return `@page { size: ${size} portrait; margin: ${margin}; }`;
}
