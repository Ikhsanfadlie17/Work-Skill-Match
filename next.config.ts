import type { NextConfig } from "next";

const apiPort = process.env.WORK_SKILL_API_PORT ?? "8010";

const config: NextConfig = {
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
  async rewrites() {
    return [
      {
        source: "/api/recommendations",
        destination: `http://127.0.0.1:${apiPort}/recommendations`,
      },
    ];
  },
};

export default config;
