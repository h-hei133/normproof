import { chmod } from "node:fs/promises";

await chmod(
  new URL("../dist/adapters/cli-supervisor/np.js", import.meta.url),
  0o755
);
