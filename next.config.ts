import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.E2E_DIST_DIR ?? ".next",
};

export default nextConfig;
