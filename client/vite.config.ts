import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: process.env["BASE_PATH"] || "/",
  plugins: [react(), tailwindcss()],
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
  },
});
