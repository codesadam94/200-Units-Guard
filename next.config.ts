import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The project keeps its agent instructions in CLAUDE.md, so `next dev` must not write
  // an AGENTS.md (agent rules) or add upgrade reminders to it (agentUpgrade).
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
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
