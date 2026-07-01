import type { RunInputs, EvidenceContentReader } from "../../../contracts/base/types.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import type { CompiledObligation, EvaluatedObligation } from "../compiled-obligations.js";

export type ClosureEvaluator = (
  compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  reader: EvidenceContentReader
) => Promise<EvaluatedObligation>;
