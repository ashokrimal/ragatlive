import type { NextConfig } from "next";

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
  // `pg` is a native CommonJS driver; keep it out of the server bundle.
  serverExternalPackages: ["pg"],
};

export default nextConfig;