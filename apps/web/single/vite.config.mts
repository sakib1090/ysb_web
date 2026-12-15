// Builds the web app (public site and member dashboards) into ONE self-contained HTML file. The Admin Panel is a separate app.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import path from "node:path";

const here = import.meta.dirname;
export default defineConfig({
  root: here,
  plugins: [react(), tailwindcss(), viteSingleFile({ removeViteModuleLoader: true })],
  define: {
    "process.env.NEXT_PUBLIC_DEMO_MODE": JSON.stringify("true"),
    "process.env.NEXT_PUBLIC_YSB_OFFLINE": JSON.stringify("true"),
  },
  resolve: {
    alias: [
      { find: /^next\/link$/, replacement: path.resolve(here, "shims/link.tsx") },
      { find: /^next\/navigation$/, replacement: path.resolve(here, "shims/navigation.ts") },
      { find: /^@ysb\/shared$/, replacement: path.resolve(here, "../../../packages/shared/src/index.ts") },
      { find: /^@ysb\/ui\//, replacement: path.resolve(here, "../../../packages/ui/src") + "/" },
      // Website content: starting content instead of the CMS database. Markdown rendering is the real module.
      { find: /^@ysb\/core\/services\/content$/, replacement: path.resolve(here, "shims/content.ts") },
      { find: /^@ysb\/core\/cms\/markdown$/, replacement: path.resolve(here, "../../../packages/core/src/cms/markdown.ts") },
      { find: /^@ysb\/core\/json-ld$/, replacement: path.resolve(here, "../../../packages/core/src/json-ld.ts") },
      { find: /^@\/lib\/cms$/, replacement: path.resolve(here, "shims/cms.ts") },
      { find: /^@\/components\/cms\/page$/, replacement: path.resolve(here, "shims/cms-page.tsx") },
      // Offline demo build: no server, so the API-backed modules are swapped for localStorage/demo-data versions.
      { find: /^@\/lib\/store$/, replacement: path.resolve(here, "shims/store.ts") },
      { find: /^@\/lib\/data$/, replacement: path.resolve(here, "shims/data.ts") },
      { find: /^@\/lib\/api$/, replacement: path.resolve(here, "shims/api.ts") },
      { find: /^@\/lib\/admin-api$/, replacement: path.resolve(here, "shims/admin-api.ts") },
      { find: /^@\//, replacement: path.resolve(here, "../src") + "/" },
    ],
    dedupe: ["react", "react-dom"],
  },
  build: { outDir: path.resolve(here, "dist"), emptyOutDir: true, assetsInlineLimit: 100_000_000, cssCodeSplit: false, chunkSizeWarningLimit: 10_000 },
  server: { fs: { allow: [path.resolve(here, "../../..")] } },
});
