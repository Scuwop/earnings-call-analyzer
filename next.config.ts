import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/": ["./data/seed/bundle.json"],
    "/calendar": ["./data/seed/bundle.json"],
    "/companies": ["./data/seed/bundle.json"],
    "/companies/[ticker]": ["./data/seed/bundle.json"],
    "/reports/[ticker]/[id]": ["./data/seed/bundle.json"],
    "/method": ["./data/seed/bundle.json"],
    "/api/cron/refresh": ["./data/seed/bundle.json"],
  },
};

export default nextConfig;
