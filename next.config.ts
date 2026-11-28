import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// En producción la web cuelga de duario.alwaysdata.net/suscroll.
// En local (next dev) se abre en la raíz.
const basePath =
  process.env.NODE_ENV === "production" ? "/suscroll" : process.env.SUSCROLL_BASE_PATH || "";

const nextConfig: NextConfig = {
  ...(basePath ? { basePath } : {}),
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  allowedDevOrigins: ["127.0.0.1", "*.trycloudflare.com"],
  turbopack: {
    root: path.dirname(fileURLToPath(import.meta.url)),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
