import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // All repository tests live here. Local research copies under tmp are not test inputs.
    include: ["test/**/*.test.ts"]
  }
});
