// Run with `npm run recapPosts`, from the root of the repository.
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
await build({
  root,
  configFile: `${root}/vite.server.config.ts`,
  logLevel: "warn",
  build: {
    ssr: "src/recapPosts/make.tsx",
    // Leaves the link previews' code where it is.
    emptyOutDir: false,
    rollupOptions: { output: { entryFileNames: "recapPosts.js" } },
  },
});
const { makeRecapPosts } = await import("../out-server/recapPosts.js");
for (const file of await makeRecapPosts("recap-posts")) console.log(file);
