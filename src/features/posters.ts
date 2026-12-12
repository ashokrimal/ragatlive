import encodeQR from "qr";
import { getActiveCountryPack } from "@/data/countries";

export const POSTER_SIZES = ["A4", "A3"] as const;
export type PosterSize = (typeof POSTER_SIZES)[number];

export type PosterKind = "request" | "donor";

export function posterDistrict(value: string | undefined): string | null {
  const name = value?.trim();
  if (!name) return null;
  return getActiveCountryPack().districts.some((district) => district.name === name) ? name : null;
}

/** Page path that the QR opens. The form reads the district from the query. */
export function posterTarget(
  kind: PosterKind,
  district: string | null,
): string {
  const path = kind === "donor" ? "/donor" : "/request";
  return district ? `${path}?district=${encodeURIComponent(district)}` : path;
}

export function posterQrSvg(url: string): string {
  return encodeQR(url, "svg", {
    ecc: "high",
    border: 4,
    scale: 8,
  });
}
