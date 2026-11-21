import { captureFile, type CaptureObservation } from "../capture.js";
import { isModuleGraphPath, type ModuleDependencyKind } from "../../../contracts/sidecar/module-graph.js";

type PublicEntry = { source?: string; types?: string };
export type WorkspacePackages = ReadonlyMap<string, ReadonlyMap<string, PublicEntry>>;

const MAX_PACKAGES = 256;
const MAX_BYTES = 1024 * 1024;
const MAX_EXPORTS = 4096;

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function path(value: unknown): value is string {
  return typeof value === "string" && isModuleGraphPath(value) && Buffer.byteLength(value) <= 1024 &&
    !/[\\:%?#*\[\]{}]/.test(value) && value.split("/").every(part =>
      part !== "" && part !== "." && part !== ".." && part.toLowerCase() !== "node_modules");
}

function entryTarget(directory: string, value: unknown): string | undefined {
  return typeof value === "string" && value.startsWith("./") && path(value.slice(2))
    ? `${directory}/${value.slice(2)}`
    : undefined;
}

function selection(directory: string, value: unknown, condition: string): PublicEntry {
  if (typeof value === "string") {
    const source = entryTarget(directory, value);
    return { source, types: source };
  }
  const options = record(value);
  if (!options) return {};
  const source = entryTarget(directory, Object.hasOwn(options, condition) ? options[condition] : undefined);
  const types = Object.hasOwn(options, "types") ? entryTarget(directory, options.types) : source;
  return { source, types };
}

function publicEntries(directory: string, exports: unknown, condition: string): Map<string, PublicEntry> {
  const entries = new Map<string, PublicEntry>();
  const mapping = record(exports);
  if (mapping && Object.keys(mapping).some(key => key.startsWith("."))) {
    if (Object.keys(mapping).some(key => !key.startsWith("."))) return entries;
    for (const [key, value] of Object.entries(mapping)) {
      if (key === "." || key.startsWith("./") && path(key.slice(2))) {
        entries.set(key, selection(directory, value, condition));
      }
    }
  } else if (exports !== undefined) {
    entries.set(".", selection(directory, exports, condition));
  }
  return entries;
}

/** Reads only manifests named by the root's exact workspace declarations, applying any in-memory overlay. */
export async function readWorkspacePackages(
  root: string,
  condition: string,
  observation: CaptureObservation,
  maxFileBytes = MAX_BYTES,
  maxTotalBytes = MAX_BYTES,
  overlay?: ReadonlyMap<string, string | null>
): Promise<{ packages: WorkspacePackages; bytes: number } | { failure: string }> {
  const maximum = Math.min(maxTotalBytes, MAX_BYTES);
  let bytes = 0;
  const read = async (file: string): Promise<{ manifest: Record<string, unknown> } | { failure: string }> => {
    let text: string;
    if (overlay?.has(file)) {
      const proposed = overlay.get(file);
      if (proposed === null || proposed === undefined) {
        return { failure: "missing: workspace package manifest was removed in the proposed patch" };
      }
      const size = Buffer.byteLength(proposed, "utf8");
      if (size > Math.min(maxFileBytes, maximum - bytes)) {
        return { failure: "oversized: workspace package manifest exceeds byte limit" };
      }
      bytes += size;
      text = proposed;
    } else {
      const captured = await captureFile(root, file, Math.min(maxFileBytes, maximum - bytes), observation);
      if ("failure" in captured) return captured;
      bytes += captured.bytes.length;
      text = captured.bytes.toString("utf8");
    }
    try {
      const manifest = record(JSON.parse(text));
      if (manifest !== undefined) return { manifest };
    } catch { /* The capture cause below deliberately omits the input text. */ }
    return { failure: "invalid: workspace package manifest is not a JSON object" };
  };
  const rootPackage = await read("package.json");
  if ("failure" in rootPackage) return rootPackage;
  const directories = rootPackage.manifest.workspaces;
  if (!Array.isArray(directories)) {
    return { failure: "unsupported: workspace package declarations must contain exact relative paths" };
  }
  if (directories.length > MAX_PACKAGES) return { failure: "oversized: workspace package count exceeds its ceiling" };
  if (!directories.every(path)) return { failure: "unsupported: workspace package declarations must contain exact relative paths" };
  if (new Set(directories).size !== directories.length) return { failure: "invalid: duplicate workspace package directory" };
  const packages = new Map<string, ReadonlyMap<string, PublicEntry>>();
  let exports = 0;
  for (const directory of directories.sort()) {
    const member = await read(`${directory}/package.json`);
    if ("failure" in member) return member;
    const { name } = member.manifest;
    if (typeof name !== "string" || name.length > 214 || !/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/.test(name) ||
        name.startsWith(".") || packages.has(name)) {
      return { failure: "invalid: workspace packages must have unique supported names" };
    }
    const entries = publicEntries(directory, member.manifest.exports, condition);
    exports += entries.size;
    if (exports > MAX_EXPORTS) return { failure: "oversized: workspace package exports exceed their ceiling" };
    packages.set(name, entries);
  }
  return { packages, bytes };
}

/** Undefined means external. A known package can have a private or unavailable entry. */
export function workspaceTarget(
  packages: WorkspacePackages | undefined,
  specifier: string,
  kind: ModuleDependencyKind
): { target: string | undefined } | undefined {
  if (!packages) return undefined;
  const separator = specifier.indexOf("/", specifier.startsWith("@") ? specifier.indexOf("/") + 1 : 0);
  const name = separator < 0 ? specifier : specifier.slice(0, separator);
  const entries = packages.get(name);
  if (!entries) return undefined;
  const entry = entries.get(separator < 0 ? "." : `./${specifier.slice(separator + 1)}`);
  const target = kind === "type-only" ? entry?.types : entry?.source;
  return { target: kind === "value" && /\.d\.[cm]?ts$/.test(target ?? "") ? undefined : target };
}
