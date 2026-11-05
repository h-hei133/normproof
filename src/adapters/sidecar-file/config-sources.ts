import { captureFile, capturePaths, type CaptureObservation } from "./capture.js";
import { CONFIG_SOURCE_LIMITS, type CapturedConfigSource, collectionFailure, type CollectionFailure } from "../../contracts/proof/canonical-records.js";

/** Only acquisition lives here; the engine interprets these captured bytes. */
export async function captureConfigSources(root: string): Promise<
  { status: "captured"; sources: readonly CapturedConfigSource[]; observation: CaptureObservation } | CollectionFailure
> {
  const observation: CaptureObservation = { sources: {}, paths: [], limits: {} };
  const fromFailure = (failure: string, path?: string): CollectionFailure => {
    const cause = failure.split(":", 1)[0];
    const status = ["missing", "unreadable", "denied", "oversized", "invalid", "stale"].includes(cause)
      ? cause as CollectionFailure["status"] : "invalid";
    return collectionFailure(status, "config_capture_failed", path === undefined ? null : { path, start: 0, end: 1 });
  };
  const listing = await capturePaths(root, "**/*.ts", CONFIG_SOURCE_LIMITS.files, observation, true);
  if ("failure" in listing) return fromFailure(listing.failure);
  const sources: CapturedConfigSource[] = [];
  let bytes = 0;
  for (const path of listing.paths) {
    const captured = await captureFile(root, path, CONFIG_SOURCE_LIMITS.fileBytes, observation);
    if ("failure" in captured) return fromFailure(captured.failure, path);
    bytes += captured.bytes.length;
    if (bytes > CONFIG_SOURCE_LIMITS.totalBytes) return collectionFailure("oversized", "config_total_byte_limit");
    try {
      sources.push({ path, content: new TextDecoder("utf-8", { fatal: true }).decode(captured.bytes) });
    } catch {
      return collectionFailure("invalid", "config_encoding_invalid");
    }
  }
  return { status: "captured", sources, observation };
}
