import type { NextConfig } from "next";

// Static export served by Cloudflare Pages; the API runs as Pages Functions (see functions/ and server/).
// Security headers live in public/_headers.
const nextConfig: NextConfig = {
  output: "export",
  poweredByHeader: false,
  images: { unoptimized: true },
};

export default nextConfig;
