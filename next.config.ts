import type { NextConfig } from "next";

const SUPPORT_URL = "https://ashokrimal.com.np/support";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Tree-shake heavy icon/animation packages to keep the client bundle small
  // on slow 3G connections.
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  // `pg` is a native CommonJS driver; keep it out of the server bundle.
  serverExternalPackages: ["pg"],
  async redirects() {
    return [
      {
        // "Support the project" lives on the author's site.
        source: "/support",
        destination: SUPPORT_URL,
        permanent: true,
      },
    ];
  },
};

export default nextConfig;