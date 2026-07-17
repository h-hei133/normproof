import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import {
  validateFinalCandidateObservation,
  type FinalCandidateObservation
} from "./model.js";

const MAX_RECORDS = 128;

function directory(runRoot: string): string {
  return resolve(runRoot, "final-candidate-observations");
}

function missing(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

export async function loadFinalCandidateObservations(input: {
  runRoot: string;
  runId: string;
}): Promise<
  | { status: "ok"; records: FinalCandidateObservation[] }
  | { status: "failed"; reason: string; message: string }
> {
  const root = directory(input.runRoot);
  let names: string[];
  try {
    names = await readdir(root);
  } catch (error) {
    if (missing(error)) return { status: "ok", records: [] };
    return { status: "failed", reason: "final_observation_unreadable", message: "final observation directory is unreadable" };
  }
  if (names.length === 0 || names.length > MAX_RECORDS
      || names.some((name) => !/^[a-f0-9]{64}\.json$/.test(name))) {
    return { status: "failed", reason: "final_observation_ambiguous", message: "final observation directory contains an invalid record set" };
  }
  const records: FinalCandidateObservation[] = [];
  for (const name of [...names].sort()) {
    const path = join(root, name);
    const read = await readContainedValidatedJsonFile(root, path, validateFinalCandidateObservation);
    if (read.status !== "ok" || `${read.value.candidateIdentity}.json` !== name) {
      return { status: "failed", reason: "final_observation_invalid", message: "final observation record is missing, unreadable, or invalid" };
    }
    if (read.value.runId !== input.runId) {
      return { status: "failed", reason: "final_observation_run_mismatch", message: "final observation record belongs to another run" };
    }
    records.push(read.value);
  }
  return { status: "ok", records };
}

export async function storeFinalCandidateObservation(input: {
  runRoot: string;
  observation: FinalCandidateObservation;
}): Promise<
  | { status: "ok"; reused: boolean; record: FinalCandidateObservation; path: string; proofEvidence: false; proofTruth: false }
  | { status: "failed"; reason: string; message: string; proofEvidence: false }
> {
  let expected: FinalCandidateObservation;
  try {
    expected = validateFinalCandidateObservation(input.observation);
  } catch (error) {
    return { status: "failed", reason: "final_observation_invalid", message: String(error), proofEvidence: false };
  }
  const loaded = await loadFinalCandidateObservations({ runRoot: input.runRoot, runId: expected.runId });
  if (loaded.status !== "ok") return { ...loaded, proofEvidence: false };
  const existing = loaded.records.find((record) => record.candidateIdentity === expected.candidateIdentity);
  if (existing) {
    return JSON.stringify(existing) === JSON.stringify(expected)
      ? { status: "ok", reused: true, record: existing, path: join(directory(input.runRoot), `${expected.candidateIdentity}.json`), proofEvidence: false, proofTruth: false }
      : { status: "failed", reason: "final_observation_conflict", message: "a different final observation already exists for this candidate", proofEvidence: false };
  }
  const root = directory(input.runRoot);
  const path = join(root, `${expected.candidateIdentity}.json`);
  try {
    await writeContainedJsonFileExclusive(input.runRoot, path, expected);
  } catch {
    const raced = await loadFinalCandidateObservations({ runRoot: input.runRoot, runId: expected.runId });
    const matched = raced.status === "ok"
      ? raced.records.find((record) => record.candidateIdentity === expected.candidateIdentity)
      : undefined;
    if (matched && JSON.stringify(matched) === JSON.stringify(expected)) {
      return { status: "ok", reused: true, record: matched, path, proofEvidence: false, proofTruth: false };
    }
    return { status: "failed", reason: "final_observation_write_failed", message: "final observation could not be stored completely", proofEvidence: false };
  }
  const confirmed = await loadFinalCandidateObservations({ runRoot: input.runRoot, runId: expected.runId });
  const matched = confirmed.status === "ok"
    ? confirmed.records.find((record) => record.candidateIdentity === expected.candidateIdentity)
    : undefined;
  if (!matched || JSON.stringify(matched) !== JSON.stringify(expected)) {
    return { status: "failed", reason: "final_observation_write_failed", message: "final observation could not be confirmed", proofEvidence: false };
  }
  return { status: "ok", reused: false, record: matched, path, proofEvidence: false, proofTruth: false };
}
