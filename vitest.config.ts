import { configDefaults, defineConfig } from "vitest/config";
import path from "path";
import "dotenv/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Integración Postgres: necesitan DB de test y su gate → npm run test:integration
    // (vitest.integration.config.ts). Sin esto, `npm test` falla sin DB.
    exclude: [
      ...configDefaults.exclude,
      "src/lib/mercadolibre/__tests__/postgres-state-sync.test.ts",
      "src/lib/tiendanube/__tests__/postgres-integration.test.ts",
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "server-only": path.resolve(__dirname, "./src/test-stubs/server-only.ts"),
    },
  },
});
