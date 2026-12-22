import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/shared/utils";

const siteUrl = absoluteUrl();

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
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
  ];
  return paths.map((path) => ({
    url: `${siteUrl}${path}`,
  }));
}
