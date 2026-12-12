import { defineConfig } from "vitest/config";

// Kept separate from vite.config.ts so tests don't load the Tailwind / single-file build plugins.
export default defineConfig({
  test: {
    // Pure-logic tests run in plain Node (fast). Tests that need a browser-like DOM opt in with a
    // `// @vitest-environment jsdom` comment on the first line of the file.
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
