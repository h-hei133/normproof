import { BASELINE_FIELDS, type BaselineField } from "./obligation-expression.js";

/** Numeric value terms and module identity ceilings have separate, versioned ownership. */
export type Baseline = {
  version: 2;
  values: Partial<Record<BaselineField, number>>;
  moduleFunctionSeed: number;
  moduleFunctionCeilings: Record<string, number>;
};

export type BaselineMigration = {
  fromVersion: 1 | 2 | null;
  toVersion: 2;
  staleBaselineEntries: { module: string; reason: "absent_from_current_modules" }[];
};

export type BaselineReadResult =
  | { status: "ready"; baseline: Baseline }
  | { status: "stale"; kind: "baseline-migration"; fromVersion: 1; toVersion: 2; failure: string }
  | { status: "invalid" | "unavailable"; failure: string };

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isModuleIdentity(path: string): boolean {
  return path.length > 0 && path.trim() === path && !/^[A-Za-z]:/.test(path)
    && !/[\\\x00-\x1f\x7f]/.test(path)
    && path.split("/").every(segment => segment !== "" && segment !== "." && segment !== "..");
}

/** Selects the effective ceiling of a normalized module path: never below the configured seed, preserving higher accepted legacy ceilings. */
export function moduleFunctionCeiling(baseline: Baseline, modulePath: string): number {
  if (!Object.hasOwn(baseline.moduleFunctionCeilings, modulePath)) {
    return baseline.moduleFunctionSeed;
  }
  return Math.max(baseline.moduleFunctionSeed, baseline.moduleFunctionCeilings[modulePath]);
}

/** Closed parsing is shared by acquisition, the bounded engine reader and explicit acceptance. */
export function parseBaseline(value: unknown): BaselineReadResult {
  const invalid = (failure: string): BaselineReadResult => ({ status: "invalid", failure });
  if (!record(value)) return invalid("baseline must be a JSON object");
  const legacy = !Object.hasOwn(value, "version");
  if (!legacy && value.version !== 2) return invalid("baseline version must be 2");
  const fields = legacy ? value : value.values;
  if (!record(fields)) return invalid("baseline values must be an object");
  const values: Baseline["values"] = {};
  for (const [key, raw] of Object.entries(fields)) {
    if (!BASELINE_FIELDS.includes(key as BaselineField)) return invalid("baseline has an unknown numeric field");
    if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0) {
      return invalid(`baseline field '${key}' must be a non-negative integer`);
    }
    values[key as BaselineField] = raw;
  }
  if (legacy) return {
    status: "stale", kind: "baseline-migration", fromVersion: 1, toVersion: 2,
    failure: "baseline-migration stale: flat numeric baseline requires explicit baseline accept"
  };
  if (Object.keys(value).some(key => !["version", "values", "moduleFunctionSeed", "moduleFunctionCeilings"].includes(key))) {
    return invalid("baseline has an unknown top-level field");
  }
  const seed = value.moduleFunctionSeed;
  if (typeof seed !== "number" || !Number.isSafeInteger(seed) || seed < 0) {
    return invalid("baseline moduleFunctionSeed must be a non-negative integer");
  }
  if (!record(value.moduleFunctionCeilings)) return invalid("baseline moduleFunctionCeilings must be an object");
  const ceilings: Record<string, number> = Object.create(null);
  for (const [module, ceiling] of Object.entries(value.moduleFunctionCeilings)) {
    if (!isModuleIdentity(module)) return invalid("baseline module identity must be a normalized workspace-relative POSIX path");
    if (typeof ceiling !== "number" || !Number.isSafeInteger(ceiling) || ceiling < 0) {
      return invalid("baseline module ceiling must be a non-negative integer");
    }
    ceilings[module] = ceiling;
  }
  return { status: "ready", baseline: { version: 2, values, moduleFunctionSeed: seed, moduleFunctionCeilings: ceilings } };
}
