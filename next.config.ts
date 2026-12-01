import type { NextConfig } from "next";

const SUPPORT_URL = "https://ashokrimal.com.np/support";

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
