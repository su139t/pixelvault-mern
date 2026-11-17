import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sharp", "teleproto"],
  outputFileTracingIncludes: {
    "/api/images": ["./ai/cactus/**/*"],
  },
  poweredByHeader: false,
};

export default nextConfig;

import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());
