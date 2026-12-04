import type { NextConfig } from "next";

import { LEGACY_ROUTES, MOVED_ROUTES } from "./src/lib/routes";

const nextConfig: NextConfig = {
  // A check build can write elsewhere (NEXT_DIST_DIR=.next-check) without touching a running dev server.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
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

