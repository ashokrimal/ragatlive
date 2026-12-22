import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/shared/utils";

const siteUrl = absoluteUrl();

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/request",
        "/donor",
        "/blood-banks",
        "/blood-bank-stock",
        "/support",
        "/bots",
        "/telegram",
        "/discord",
        "/contributors",
        "/limitations",
        "/terms-of-service",
        "/privacy-policy",
      ],
      disallow: ["/r/", "/api/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
