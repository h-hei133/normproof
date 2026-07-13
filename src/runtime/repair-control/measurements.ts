import { stat } from "node:fs/promises";

export function serializedRecordByteSize(value: unknown): number {
  return Buffer.byteLength(`${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function deriveElapsedMs(loopCreatedAt: string, transitionCreatedAt: string): number {
  const loopMs = Date.parse(loopCreatedAt);
  const transitionMs = Date.parse(transitionCreatedAt);
  if (!Number.isFinite(loopMs) || !Number.isFinite(transitionMs) || transitionMs < loopMs) {
    throw new Error("transition timestamp must be at or after loop creation");
  }
  return transitionMs - loopMs;
}

export async function calculateRepairControlStorageBytes(input: {
  physicalPaths: readonly string[];
  candidateByteSizes?: readonly number[];
}): Promise<number> {
  const sizes = await Promise.all(input.physicalPaths.map(async (path) => {
    try {
      return (await stat(path)).size;
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") {
        return 0;
      }
      throw error;
    }
  }));
  return sizes.reduce((total, size) => total + size, 0) +
    (input.candidateByteSizes ?? []).reduce((total, size) => total + size, 0);
}
