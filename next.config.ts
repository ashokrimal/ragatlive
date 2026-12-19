import type { NextConfig } from "next";

/**
 * A report-only CSP first. It names the sources the site already uses (own
 * fonts, GitHub avatars, the district map and Cloudflare analytics) so the
 * reports stay useful. Enforce it after the reports are clean.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: wss:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "frame-src 'none'",
].join("; ");

const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), payment=(), geolocation=(self)",
  },
  {
    key: "Content-Security-Policy-Report-Only",
    value: contentSecurityPolicy,
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  // The accessibility test starts its own dev server. A separate build folder
  // lets it run while a normal `npm run dev` is open on `.next`.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  poweredByHeader: false,
  // Tree-shake heavy icon/animation packages to keep the client bundle small
  // on slow 3G connections.
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    const canonicalUrl = (
      process.env.NEXT_PUBLIC_SITE_URL || "https://ragatlive.vercel.app"
    ).replace(/\/$/, "");
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "rakta.ashokrimal.com.np" }],
        destination: `${canonicalUrl}/:path*`,
        permanent: true,
      },
    ];
  },
  // `pg` is a native CommonJS driver; keep it out of the server bundle.
  serverExternalPackages: ["pg"],
  // The certificate route reads these files at runtime; include them in the
  // traced serverless bundle so a deployed function can embed the font.
  outputFileTracingIncludes: {
    "/api/donors/[id]/certificate": ["./public/fonts/*.ttf"],
  },
};

export default nextConfig;