import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** Vercel previews show their own link preview picture, since the live site may not have it yet. */
function previewPicture(): Plugin {
  const { VERCEL_ENV, VERCEL_BRANCH_URL, VERCEL_URL } = process.env;
  const host = VERCEL_ENV === "preview" ? VERCEL_BRANCH_URL || VERCEL_URL : undefined;
  return {
    name: "preview-picture",
    transformIndexHtml: (html) =>
      host ? html.replace("https://www.utdgrades.com/api/og", `https://${host}/api/og`) : html,
  };
}

export default defineConfig({
  base: process.env["BASE_PATH"] || "/",
  plugins: [react(), tailwindcss(), previewPicture()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  assetsInclude: ["**/*.sqlite3"],
  server: {
    // The database lives next door, in ../db.
    fs: { allow: [".."] },
  },
  build: {
    outDir: "out",
    // vercel.json serves /static with a long-lived cache header; every file name in it is hashed.
    assetsDir: "static",
    rollupOptions: {
      output: {
        assetFileNames: (asset) =>
          // Adding the .txt extension "tricks" static hosts into gzipping the db file
          asset.names.some((name) => name.endsWith(".sqlite3"))
            ? "static/[name]-[hash][extname].txt"
            : "static/[name]-[hash][extname]",
      },
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    // Some tests go through the whole database, which can take over 5 seconds on GitHub's machines.
    testTimeout: 20_000,
  },
});
