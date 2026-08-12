import { chmod } from "node:fs/promises";

await chmod(
  new URL("../dist/adapters/cli/normproof.js", import.meta.url),
  0o755
);
