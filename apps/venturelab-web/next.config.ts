import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every VentureLab page depends on the signed-in user, so pages render per
  // request. Cache Components and partial prefetching are left off until a
  // page has content worth caching (decision 0007).
  transpilePackages: ["@abe/ui", "@abe/supabase-auth"],
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
