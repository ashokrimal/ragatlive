import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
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