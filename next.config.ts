import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `pg` is a native CommonJS driver; keep it out of the server bundle.
  serverExternalPackages: ["pg"],
};

export default nextConfig;
