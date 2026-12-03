import { defineConfig } from "vitest/config";
import path from "path";
import "dotenv/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "src/lib/mercadolibre/__tests__/postgres-state-sync.test.ts",
      "src/lib/tiendanube/__tests__/postgres-integration.test.ts",
    ],
    passWithNoTests: false,
    bail: 1,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "server-only": path.resolve(__dirname, "./src/test-stubs/server-only.ts"),
    },
  },
});
