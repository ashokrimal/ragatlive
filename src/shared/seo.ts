import type { Metadata } from "next";
import { absoluteUrl } from "./utils";

export const SITE_NAME = "RagatLive";

export function pageMetadata(input: {
  title: string;
  description: string;
  path: string;
  twitterCard?: "summary" | "summary_large_image";
}): Metadata {
  const socialTitle = `${input.title} · ${SITE_NAME}`;
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: input.path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: socialTitle,
      description: input.description,
      url: absoluteUrl(input.path),
    },
    twitter: {
      card: input.twitterCard ?? "summary_large_image",
      title: socialTitle,
      description: input.description,
    },
  };
}
