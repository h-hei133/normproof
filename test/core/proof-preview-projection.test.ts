import { describe, expect, it } from "vitest";
import type { AdmittedEvidencePointer } from "../../src/contracts/proof/evidence-admission/types.js";
import type { RunInputs } from "../../src/contracts/index.js";
import {
  buildImmutableRunInputs,
  integrateImmutableRunInputs
} from "../../src/core/run-inputs/index.js";
import {
  buildProofPreviewProjection
} from "../../src/core/proof-preview/index.js";

const HASH = "a".repeat(64);

function admitted(overrides: Partial<AdmittedEvidencePointer> = {}): AdmittedEvidencePointer {
  return {
    disposition: "admitted",
    admittedEvidencePointerId: "admitted_pointer_one",
    sourceCandidateId: "candidate_one",
    targetEvidenceId: "verification_output",
    sourceIdentity: "verification_output_source",
    normalizedPath: "verification/check_one/record_one/stdout.txt",
    authority: "A0",
    byteSize: 6,
    hashStrategy: "sha256",
    hashValue: HASH,
    sourceKind: "command",
    ...overrides
  };
}

function projectionInput(overrides: Record<string, unknown> = {}) {
  return {
    sourceAdmissionId: "supervisor_admission_source_one",
    requiredEvidenceTargets: [
      { evidenceId: "verification_output", requiredAuthority: "A0" as const }
    ],
    admittedEvidencePointers: [admitted()],
    ...overrides
  };
}

function objectKeys(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(objectKeys);
  if (value === null || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  return [...Object.keys(record), ...Object.values(record).flatMap(objectKeys)];
}

describe("proof preview projection", () => {
  it("builds deterministic deeply immutable pointer-only bytes", () => {
    const first = buildProofPreviewProjection(projectionInput());
    const second = buildProofPreviewProjection(structuredClone(projectionInput()));

    expect(first.projectionId).toBe(second.projectionId);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(first.items).toEqual([
      {
        targetEvidenceId: "verification_output",
        normalizedPath: "verification/check_one/record_one/stdout.txt",
        authority: "A0",
        byteSize: 6,
        hashStrategy: "sha256",
        hashValue: HASH,
        sourceCandidateId: "candidate_one",
        admittedEvidencePointerId: "admitted_pointer_one",
        sourceAdmissionId: "supervisor_admission_source_one"
      }
    ]);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.items)).toBe(true);
    expect(Object.isFrozen(first.items[0])).toBe(true);
    expect(objectKeys(first)).not.toEqual(expect.arrayContaining([
      "content",
      "stdout",
      "stderr",
      "callback",
      "handle"
    ]));
  });

  it("rejects unknown, duplicate, mismatched, and incomplete targets", () => {
    expect(() => buildProofPreviewProjection(projectionInput({
      admittedEvidencePointers: [admitted({ targetEvidenceId: "unknown_evidence" })]
    }))).toThrow(/unknown evidence target/);

    expect(() => buildProofPreviewProjection(projectionInput({
      admittedEvidencePointers: [admitted(), admitted({
        admittedEvidencePointerId: "admitted_pointer_two",
        sourceCandidateId: "candidate_two"
      })]
    }))).toThrow(/duplicate evidence target/);

    expect(() => buildProofPreviewProjection(projectionInput({
      admittedEvidencePointers: [admitted({ authority: "A1" })]
    }))).toThrow(/authority mismatch/);

    for (const invalid of [
      admitted({ normalizedPath: null }),
      admitted({ normalizedPath: "/absolute/output.txt" }),
      admitted({ normalizedPath: "verification/../output.txt" }),
      admitted({ byteSize: -1 }),
      admitted({ hashValue: "short" })
    ]) {
      expect(() => buildProofPreviewProjection(projectionInput({
        admittedEvidencePointers: [invalid]
      }))).toThrow();
    }
  });

  it("preserves the baseline and returns deeply immutable integrated RunInputs", () => {
    const input: RunInputs = {
      runId: "run_preview_one",
      taskText: "Evaluate admitted evidence without writing proof artifacts.",
      taskAllowsMutation: true,
      evidences: {
        existing_evidence: {
          id: "existing_evidence",
          path: "evidence/existing.txt",
          present: true,
          byteSize: 4,
          contentLoaded: false,
          hash: "b".repeat(64)
        }
      }
    };
    const baseline = buildImmutableRunInputs(input);
    const before = structuredClone(baseline);
    const projection = buildProofPreviewProjection(projectionInput());
    const integrated = integrateImmutableRunInputs(baseline, projection);

    expect(baseline).toEqual(before);
    expect(input).toEqual(before);
    expect(integrated).not.toBe(baseline);
    expect(integrated).toMatchObject({
      runId: baseline.runId,
      taskText: baseline.taskText,
      taskAllowsMutation: baseline.taskAllowsMutation,
      evidences: {
        existing_evidence: baseline.evidences?.existing_evidence,
        verification_output: {
          id: "verification_output",
          path: "verification/check_one/record_one/stdout.txt",
          present: true,
          byteSize: 6,
          contentLoaded: false,
          hash: HASH
        }
      }
    });
    expect(Object.isFrozen(baseline)).toBe(true);
    expect(Object.isFrozen(baseline.evidences)).toBe(true);
    expect(Object.isFrozen(integrated)).toBe(true);
    expect(Object.isFrozen(integrated.evidences)).toBe(true);
    expect(Object.isFrozen(integrated.evidences?.verification_output)).toBe(true);
    expect(Object.keys(integrated).sort()).toEqual([
      "evidences",
      "runId",
      "taskAllowsMutation",
      "taskText"
    ]);

    expect(() => integrateImmutableRunInputs(buildImmutableRunInputs({
      ...input,
      evidences: {
        ...input.evidences,
        verification_output: {
          id: "verification_output",
          path: "evidence/prior.txt",
          present: true,
          byteSize: 5,
          contentLoaded: false
        }
      }
    }), projection)).toThrow(/already exists/);
  });
});
