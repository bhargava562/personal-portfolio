import { defineConfig } from "astro/config";
import preact from "@astrojs/preact";
import cloudflare from "@astrojs/cloudflare";
import sitemap from "@astrojs/sitemap";

// https://astro.build/config
export default defineConfig({
  site: process.env.SITE_URL || "https://bhargavaa.dev",
  trailingSlash: "never",
  adapter: cloudflare(),
  integrations: [preact(), sitemap()],
  devToolbar: {
    enabled: false,
  },
  security: {
    checkOrigin: true,
  },
  vite: {
    envDir: "../..",
    build: {
      assetsInlineLimit: (filePath) =>
        filePath.endsWith(".js") || filePath.endsWith(".mjs") ? false : undefined,
    },
    server: {
      allowedHosts: [".ngrok-free.app", ".ngrok-free.dev", ".ngrok.io", ".ngrok.app"],
    },
  },
});
