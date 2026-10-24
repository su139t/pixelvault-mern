import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sharp", "teleproto"],
  poweredByHeader: false,
};

export default nextConfig;
