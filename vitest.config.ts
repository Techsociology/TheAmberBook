import { defineConfig } from "vitest/config";

// Kept separate from vite.config.ts so tests don't load the Tailwind / single-file build plugins.
export default defineConfig({
  // Tests always run as a development build, so nothing ever checks for updates by accident.
  define: { __APP_VERSION__: JSON.stringify("0.0.0") },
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
