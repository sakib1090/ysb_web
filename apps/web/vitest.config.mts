import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only.ts"),
      "@ysb/shared": path.resolve(import.meta.dirname, "../../packages/shared/src/index.ts"),
      "@ysb/core": path.resolve(import.meta.dirname, "../../packages/core/src"),
      "@ysb/ui": path.resolve(import.meta.dirname, "../../packages/ui/src"),
      "@admin": path.resolve(import.meta.dirname, "../admin/src"),
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  test: {
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" } },
      // Requires DATABASE_URL pointing at a MongoDB replica set or Atlas cluster. Uses a throw-away database per run.
      { extends: true, test: { name: "integration", include: ["tests/integration/**/*.test.ts"], environment: "node", env: { CATALOG_CACHE_MS: "0", CONTENT_CACHE_MS: "0", RATE_LIMIT_DISABLED: "1", DEMO_LOGIN_ENABLED: "true", CMS_PREVIEW_SECRET: "test-preview-secret-0123456789-abcdefghij" }, testTimeout: 30_000, hookTimeout: 120_000, fileParallelism: false } },
    ],
  },
});
