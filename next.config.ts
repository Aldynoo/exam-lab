import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "sql.js"],
  transpilePackages: [
    "@univerjs/presets",
    "@univerjs/preset-sheets-core",
  ],
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;
