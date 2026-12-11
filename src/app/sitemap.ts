import type { MetadataRoute } from "next";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : undefined) ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined) ??
  "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/request",
    "/donor",
    "/donors",
    "/bots",
    "/whatsapp",
    "/contributors",
    "/limitations",
    "/terms-of-service",
    "/privacy-policy",
  ];
  return paths.map((path) => ({
    url: `${siteUrl}${path}`,
  }));
}
