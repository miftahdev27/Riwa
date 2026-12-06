import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Product photography is static and changes only when the Owner uploads a new file. Keeping the
  // optimizer's output for 31 days avoids re-encoding and re-sending the same image to each visitor.
  images: {
    minimumCacheTTL: 2_678_400,
  },
  async headers() {
    return [{
      // Generated icon sprites change only when the icon set is rebuilt.
      source: "/icons/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
    }, {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      ],
    }];
  },
};

export default nextConfig;
