import type {
  ContractTaskManifest,
  ContractLedger,
  ContractEnforcement,
  ContractOpenObligations
} from "./contract-dto.js";
import type {
  RunInputs,
  EvidenceContentReader,
  EvidencePointer,
  EvidenceMap,
  TypedEvidenceReadResult
} from "./types.js";
import { lookupEvidencePointer } from "./evidence-helpers.js";
import { classifyEvidenceFailure } from "../proof/obligation-expression.js";
import {
  requireString,
  requireBoolean,
  requireMaybeEmptyString as requireStringOrEmpty,
  isStringArray
} from "../../utils/schema-validation.js";

// Re-export lifecycle phase types and validators
export {
  type InitInput,
  type InitOutput,
  validateInitInput,
  validateInitOutput
} from "./lifecycle-init-contracts.js";

export {
  type VerifyInput,
  type VerifyOutput,
  type CheckInput,
  type CheckOutput,
  type AsyncVerifyInput,
  type AsyncVerifyOutput,
  type AsyncCheckInput,
  type AsyncCheckOutput,
  type EventStreamMessage,
  validateVerifyInput,
  validateVerifyOutput,
  validateCheckInput,
  validateCheckOutput,
  validateAsyncVerifyInput,
  validateAsyncVerifyOutput,
  validateAsyncCheckInput,
  validateAsyncCheckOutput,
  validateEventStreamMessage,
  validateEvidencePointer,
  validateRunInputs
} from "./lifecycle-execution-contracts.js";

// Type aliases for backward compatibility
export type TaskManifest = ContractTaskManifest;
export type ProofObligationLedger = ContractLedger;
export type EnforcementResult = ContractEnforcement;
export type OpenObligationsSummary = ContractOpenObligations;

export type CaptureBeforeInput = {
  workspace: string;
};

export type CaptureBeforeOutput = {
  gitStatusBefore: string;
  gitDiffBefore: string;
};

export type CaptureAfterInput = {
  workspace: string;
};

export type CaptureAfterOutput = {
  gitStatusAfter: string;
  gitDiffAfter: string;
  changedFiles: string[];
};

export function validateCaptureBeforeInput(data: unknown): CaptureBeforeInput {
  if (typeof data !== "object" || data === null) {
    throw new Error("CaptureBeforeInput must be an object");
  }
  const obj = data as Record<string, unknown>;
  return {
    workspace: requireString(obj.workspace, "workspace")
  };
}

export function validateCaptureBeforeOutput(data: unknown): CaptureBeforeOutput {
  if (typeof data !== "object" || data === null) {
    throw new Error("CaptureBeforeOutput must be an object");
  }
  const obj = data as Record<string, unknown>;
  return {
    gitStatusBefore: requireStringOrEmpty(obj.gitStatusBefore, "gitStatusBefore"),
    gitDiffBefore: requireStringOrEmpty(obj.gitDiffBefore, "gitDiffBefore")
  };
}

export function validateCaptureAfterInput(data: unknown): CaptureAfterInput {
  if (typeof data !== "object" || data === null) {
    throw new Error("CaptureAfterInput must be an object");
  }
  const obj = data as Record<string, unknown>;
  return {
    workspace: requireString(obj.workspace, "workspace")
  };
}

export function validateCaptureAfterOutput(data: unknown): CaptureAfterOutput {
  if (typeof data !== "object" || data === null) {
    throw new Error("CaptureAfterOutput must be an object");
  }
  const obj = data as Record<string, unknown>;
  return {
    gitStatusAfter: requireStringOrEmpty(obj.gitStatusAfter, "gitStatusAfter"),
    gitDiffAfter: requireStringOrEmpty(obj.gitDiffAfter, "gitDiffAfter"),
    changedFiles: Array.isArray(obj.changedFiles) && isStringArray(obj.changedFiles)
      ? obj.changedFiles
      : []
  };
}


function annotateEvidenceRead(
  pointer: EvidencePointer,
  annotation: { contentLoaded?: true; error?: string }
): void {
  if (Object.isFrozen(pointer)) return;
  if (annotation.contentLoaded === true) pointer.contentLoaded = true;
  if (annotation.error !== undefined) pointer.error = annotation.error;
}

export async function readEvidenceContent(
  inputs: RunInputs,
  evidenceId: string,
  reader: EvidenceContentReader,
  ruleName: string
): Promise<string> {
  if (!inputs.evidences) return "";

  const keyHyphen = evidenceId.replace(/_/g, "-");
  const keyUnderscore = evidenceId.replace(/-/g, "_");

  let meta: EvidencePointer | undefined =
    inputs.evidences[evidenceId] ??
    inputs.evidences[keyHyphen] ??
    inputs.evidences[keyUnderscore];

  if (!meta) {
    for (const ptr of Object.values(inputs.evidences)) {
      const ptrId = ptr.id;
      const ptrUnderscore = ptrId.replace(/-/g, "_");
      if (ptrId === evidenceId || ptrId === keyHyphen || ptrId === keyUnderscore ||
          ptrUnderscore === evidenceId || ptrUnderscore === keyUnderscore) {
        meta = ptr;
        break;
      }
    }
  }

  if (!meta) {
    return "";
  }
  if (!meta.present) {
    annotateEvidenceRead(meta, { error: "missing" });
    return "";
  }

  if (meta.byteSize > 10 * 1024 * 1024) {
    annotateEvidenceRead(meta, { error: "oversized" });
    return "";
  }

  try {
    const result = await reader(meta);
    annotateEvidenceRead(meta, { contentLoaded: true });
    if (result.content === null) {
      annotateEvidenceRead(meta, { error: result.error ?? "read_error" });
      return "";
    }
    return result.content;
  } catch (error) {
    annotateEvidenceRead(meta, { error: (error as Error).message ?? "read_error" });
    return "";
  }
}

export async function readEvidenceContentTyped(
  inputs: RunInputs,
  evidenceId: string,
  reader: EvidenceContentReader,
  _ruleName: string
): Promise<TypedEvidenceReadResult> {
  if (!inputs.evidences) {
    return { status: "missing", error: "RunInputs evidences is not defined." };
  }

  const meta = lookupEvidencePointer(inputs, evidenceId);

  if (!meta) {
    return { status: "missing", error: `Evidence ${evidenceId} not found in evidences map.` };
  }
  if (meta.error !== undefined) {
    return { status: classifyEvidenceFailure(meta.error), error: meta.error };
  }
  if (!meta.present) {
    annotateEvidenceRead(meta, { error: "missing" });
    return { status: "missing", error: "Evidence file is missing." };
  }

  if (meta.byteSize > 10 * 1024 * 1024) {
    annotateEvidenceRead(meta, { error: "oversized" });
    return { status: "oversized", error: "Evidence file is oversized." };
  }

  try {
    const result = await reader(meta);
    annotateEvidenceRead(meta, { contentLoaded: true });
    if (result.content === null) {
      const errStr = result.error ?? "read_error";
      annotateEvidenceRead(meta, { error: errStr });
      return {
        status: errStr === "hash_mismatch" || errStr === "evidence_hash_mismatch"
          ? "unreadable" : classifyEvidenceFailure(errStr),
        error: errStr
      };
    }
    return {
      status: "loaded",
      content: result.content
    };
  } catch (error) {
    const errStr = (error as Error).message ?? "read_error";
    annotateEvidenceRead(meta, { error: errStr });
    return {
      status: "unreadable",
      error: errStr
    };
  }
}
