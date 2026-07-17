import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import {
  freezeRunNormContext,
  validateRunNormContext,
  type RunNormContext
} from "./model.js";

export type LoadStoredRunNormContextResult =
  | { status: "absent" }
  | { status: "ok"; context: Readonly<RunNormContext>; path: string }
  | { status: "failed"; reason: string; message: string };

function paths(runRoot: string) {
  const directory = resolve(runRoot, "run-norm-context");
  return { directory, path: join(directory, "context.json") };
}

function missing(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

export async function loadStoredRunNormContext(input: {
  runRoot: string;
  runId: string;
}): Promise<LoadStoredRunNormContextResult> {
  const stored = paths(input.runRoot);
  let entries: string[];
  try {
    entries = await readdir(stored.directory);
  } catch (error) {
    if (missing(error)) return { status: "absent" };
    return { status: "failed", reason: "run_norm_context_unreadable", message: "run norm context directory is unreadable" };
  }
  if (entries.length !== 1 || entries[0] !== "context.json") {
    return { status: "failed", reason: "run_norm_context_ambiguous", message: "run norm context directory must contain exactly one canonical record" };
  }
  const read = await readContainedValidatedJsonFile(stored.directory, stored.path, validateRunNormContext);
  if (read.status !== "ok") {
    return { status: "failed", reason: "run_norm_context_invalid", message: "stored run norm context is missing, unreadable, or invalid" };
  }
  if (read.value.runId !== input.runId) {
    return { status: "failed", reason: "run_norm_context_run_mismatch", message: "stored run norm context belongs to another run" };
  }
  return { status: "ok", context: freezeRunNormContext(read.value), path: stored.path };
}

export async function storeRunNormContext(input: {
  runRoot: string;
  context: Readonly<RunNormContext>;
}): Promise<
  | { status: "ok"; reused: boolean; context: Readonly<RunNormContext>; path: string; proofEvidence: false; proofTruth: false }
  | { status: "failed"; reason: string; message: string; proofEvidence: false }
> {
  let expected: Readonly<RunNormContext>;
  try {
    expected = freezeRunNormContext(validateRunNormContext(input.context));
  } catch (error) {
    return { status: "failed", reason: "run_norm_context_invalid", message: String(error), proofEvidence: false };
  }
  const existing = await loadStoredRunNormContext({ runRoot: input.runRoot, runId: expected.runId });
  if (existing.status === "ok") {
    return JSON.stringify(existing.context) === JSON.stringify(expected)
      ? { ...existing, status: "ok", reused: true, proofEvidence: false, proofTruth: false }
      : { status: "failed", reason: "run_norm_context_conflict", message: "stored run norm context differs from the resolved context", proofEvidence: false };
  }
  if (existing.status === "failed") return { ...existing, proofEvidence: false };

  const stored = paths(input.runRoot);
  try {
    await writeContainedJsonFileExclusive(input.runRoot, stored.path, expected);
  } catch {
    const raced = await loadStoredRunNormContext({ runRoot: input.runRoot, runId: expected.runId });
    if (raced.status === "ok" && JSON.stringify(raced.context) === JSON.stringify(expected)) {
      return { ...raced, status: "ok", reused: true, proofEvidence: false, proofTruth: false };
    }
    return { status: "failed", reason: "run_norm_context_write_failed", message: "run norm context could not be stored completely", proofEvidence: false };
  }
  const confirmed = await loadStoredRunNormContext({ runRoot: input.runRoot, runId: expected.runId });
  if (confirmed.status !== "ok" || JSON.stringify(confirmed.context) !== JSON.stringify(expected)) {
    return { status: "failed", reason: "run_norm_context_write_failed", message: "stored run norm context could not be confirmed", proofEvidence: false };
  }
  return { ...confirmed, status: "ok", reused: false, proofEvidence: false, proofTruth: false };
}
