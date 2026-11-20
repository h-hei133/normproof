import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

export type ModuleDependencyKind = "value" | "type-only";

export type ModuleGraphEdge = {
  from: string;
  to: string;
  kind: ModuleDependencyKind;
};

export type UnresolvedSpecifier = {
  from: string;
  specifier: string;
};

export type ModuleGraphRecord = ModuleGraphEdge | (UnresolvedSpecifier & { kind: "unresolved" });

const SEPARATOR = " -> ";
const UNRESOLVED_PREFIX = "unresolved: ";

export function isModuleGraphField(value: string): boolean {
  return value.length > 0 && value === value.trim() &&
    !/[\0\r\n]/.test(value) && !value.includes(SEPARATOR);
}

export function isModuleGraphPath(value: string): boolean {
  return isModuleGraphField(value) && !value.startsWith(UNRESOLVED_PREFIX);
}

/** An unmarked edge is a value edge, including rows from older collectors. */
export function formatModuleGraphRecord(record: ModuleGraphRecord): string {
  switch (record.kind) {
    case "unresolved":
      return `${UNRESOLVED_PREFIX}${record.from}${SEPARATOR}${record.specifier}`;
    case "type-only":
      return `${record.from}${SEPARATOR}type-only${SEPARATOR}${record.to}`;
    case "value":
      return `${record.from}${SEPARATOR}${record.to}`;
  }
}

export function parseModuleGraphRecord(line: string): ModuleGraphRecord | null {
  if (line.startsWith(UNRESOLVED_PREFIX)) {
    const [from, specifier, excess] = line.slice(UNRESOLVED_PREFIX.length).split(SEPARATOR, 3);
    return from !== undefined && specifier !== undefined && excess === undefined &&
      isModuleGraphPath(from) && isModuleGraphField(specifier)
      ? { from, specifier, kind: "unresolved" }
      : null;
  }

  const [from, targetOrKind, target, excess] = line.split(SEPARATOR, 4);
  if (from === undefined || !isModuleGraphPath(from)) return null;
  if (target === undefined && targetOrKind !== undefined && isModuleGraphPath(targetOrKind)) {
    return { from, to: targetOrKind, kind: "value" };
  }
  return target !== undefined && targetOrKind === "type-only" && excess === undefined && isModuleGraphPath(target)
    ? { from, to: target, kind: "type-only" }
    : null;
}

/** The edge list as collected content, one graph record per line. */
export function formatModuleGraph(
  edges: readonly ModuleGraphEdge[],
  unresolved: readonly UnresolvedSpecifier[] = []
): string {
  const lines: string[] = [];
  for (const edge of edges) {
    lines.push(formatModuleGraphRecord(edge));
  }
  for (const item of unresolved) {
    lines.push(formatModuleGraphRecord({ ...item, kind: "unresolved" }));
  }
  lines.sort(compareUnicodeCodeUnits);
  return lines.length === 0 ? "" : `${lines.join("\n")}\n`;
}

/** Parses collected content back into edges. The inverse of `formatModuleGraph`. */
export function parseModuleGraph(content: string): ModuleGraphEdge[] {
  const edges: ModuleGraphEdge[] = [];
  for (const line of content.split("\n")) {
    const record = parseModuleGraphRecord(line.trim());
    if (record && record.kind !== "unresolved") edges.push(record);
  }
  return edges;
}

export function parseUnresolvedSpecifiers(content: string): UnresolvedSpecifier[] {
  const unresolved: UnresolvedSpecifier[] = [];
  for (const line of content.split("\n")) {
    const record = parseModuleGraphRecord(line.trim());
    if (record?.kind === "unresolved") unresolved.push({ from: record.from, specifier: record.specifier });
  }
  return unresolved;
}
