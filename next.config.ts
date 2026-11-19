import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "sql.js"],
  transpilePackages: [
    "@univerjs/presets",
    "@univerjs/preset-sheets-core",
  ],
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // cursor/identity.ts imports .js paths that map to .ts sources
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js", ".jsx"],
    };
    return config;
  },
  turbopack: {
    resolveExtensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
    resolveAlias: {
      "./identity.dev.js": "./identity.dev.js",
    },
  },
};

export default nextConfig;
