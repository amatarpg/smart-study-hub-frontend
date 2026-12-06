import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "*.p4.mlaiworld.com",
    "**.p4.mlaiworld.com",
    "*.vercel.run",
    "**.vercel.run",
    "*.mlaiworld.com",
    "**.mlaiworld.com",
    "*.ml.ai",
    "**.ml.ai",
    "localhost",
    "127.0.0.1",
    "*",
  ],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors *",
          },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
