import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Runs inside `firebase emulators:exec`, which sets the emulator host vars.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
      // `server-only` throws outside a React Server Components build.
      "server-only": fileURLToPath(
        new URL("./tests/support/server-only-stub.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    globals: false,
    include: [
      "tests/rules/**/*.test.ts",
      "tests/repositories/**/*.test.ts",
      "tests/actions/**/*.test.ts",
      "tests/webhooks/**/*.test.ts",
    ],
    // Every file shares one emulator project and clears it between tests.
    fileParallelism: false,
  },
});
