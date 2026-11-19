import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "sql.js"],
  transpilePackages: [
    "@univerjs/presets",
    "@univerjs/preset-sheets-core",
  ],
};

export default nextConfig;
