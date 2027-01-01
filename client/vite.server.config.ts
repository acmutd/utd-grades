import { defineConfig } from "vite";

/** Builds the code behind link previews, which runs on Vercel instead of in the browser. See ../api. */
export default defineConfig({
  publicDir: false,
  build: {
    ssr: "src/linkPreview/server.tsx",
    outDir: "out-server",
    rollupOptions: { output: { entryFileNames: "linkPreview.js" } },
  },
  ssr: {
    noExternal: true,
    // These load files of their own, from next to them.
    external: ["@vercel/og", "sql.js"],
  },
});
