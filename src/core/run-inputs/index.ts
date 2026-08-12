import type {
  EvidenceMap,
  EvidencePointer,
  RunInputs
} from "../../contracts/base/types.js";
import type { ProofEvidenceProjection } from "../proof-evidence-projection/index.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

function clonePointer(pointer: EvidencePointer, immutable: boolean): EvidencePointer {
  const cloned = {
    id: pointer.id,
    path: pointer.path,
    present: pointer.present,
    byteSize: pointer.byteSize,
    contentLoaded: pointer.contentLoaded,
    ...(pointer.hash !== undefined ? { hash: pointer.hash } : {}),
    ...(pointer.modifiedTime !== undefined ? { modifiedTime: pointer.modifiedTime } : {}),
    ...(pointer.error !== undefined ? { error: pointer.error } : {})
  };
  return immutable ? Object.freeze(cloned) : cloned;
}

function cloneEvidenceMap(
  evidences: EvidenceMap | undefined,
  immutable: boolean
): EvidenceMap | undefined {
  if (evidences === undefined) return undefined;
  const entries = Object.entries(evidences);
  if (immutable) {
    entries.sort(([left], [right]) => compareUnicodeCodeUnits(left, right));
  }
  const cloned = Object.fromEntries(
    entries.map(([evidenceId, pointer]) => [evidenceId, clonePointer(pointer, immutable)])
  );
  return immutable ? Object.freeze(cloned) : cloned;
}

function buildRunInputsCopy(input: RunInputs, immutable: boolean): RunInputs {
  const evidences = cloneEvidenceMap(input.evidences, immutable);
  const cloned = {
    runId: input.runId,
    taskText: input.taskText,
    ...(input.taskAllowsMutation !== undefined
      ? { taskAllowsMutation: input.taskAllowsMutation }
      : {}),
    ...(evidences !== undefined ? { evidences } : {})
  };
  return immutable ? Object.freeze(cloned) : cloned;
}

export function buildRunInputs(input: RunInputs): RunInputs {
  return buildRunInputsCopy(input, false);
}

export function buildImmutableRunInputs(input: RunInputs): RunInputs {
  return buildRunInputsCopy(input, true);
}

export function integrateImmutableRunInputs(
  baseline: RunInputs,
  projection: ProofEvidenceProjection
): RunInputs {
  const evidences: EvidenceMap = { ...(baseline.evidences ?? {}) };
  for (const item of projection.items) {
    if (evidences[item.targetEvidenceId] !== undefined) {
      throw new Error(`baseline evidence target already exists: ${item.targetEvidenceId}`);
    }
    evidences[item.targetEvidenceId] = {
      id: item.targetEvidenceId,
      path: item.normalizedPath,
      present: true,
      byteSize: item.byteSize,
      contentLoaded: false,
      hash: item.hashValue
    };
  }
  return buildImmutableRunInputs({
    runId: baseline.runId,
    taskText: baseline.taskText,
    ...(baseline.taskAllowsMutation !== undefined
      ? { taskAllowsMutation: baseline.taskAllowsMutation }
      : {}),
    evidences
  });
}
