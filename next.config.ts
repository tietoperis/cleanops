import type { NextConfig } from "next";

// All operational data is loaded on the client (server actions in local mode,
// in-memory store in demo mode), so Cache Components / PPR are not used.
const nextConfig: NextConfig = {
  // Separate output dirs let the e2e suite build local + demo side by side.
  distDir: process.env.NEXT_DIST_DIR || ".next",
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
