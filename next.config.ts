import type { NextConfig } from "next";

import { LEGACY_ROUTES, MOVED_ROUTES } from "./src/lib/routes";

const nextConfig: NextConfig = {
  /* config options here */
  async redirects() {
    return [
      ...LEGACY_ROUTES.map((source) => ({ source, destination: "/", permanent: false })),
      ...Object.entries(MOVED_ROUTES).map(([source, destination]) => ({ source, destination, permanent: false })),
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

