import { realpath } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export async function resolveInternalProfileResourceRoot(): Promise<string> {
  return realpath(fileURLToPath(new URL("../../../../", import.meta.url)));
}
