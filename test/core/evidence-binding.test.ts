import { describe, expect, it } from "vitest";
import { bindEvidenceToCompiledObligations } from "../../src/core/evidence-binding.js";
import { buildEvidenceRegistry } from "../../src/core/evidence-registry.js";
import type { CompiledObligation } from "../../src/engine/compiled-obligations.js";
import type { RunInputs } from "../../src/legacy/truth-kernel.js";

function compiled(overrides: Partial<CompiledObligation> = {}): CompiledObligation {
  return {
    id: "verification_passed_if_required",
    templateId: "verification_passed_if_required",
    title: "Required verification passed",
    source: "norm-profile",
    type: "verification-result",
    severity: "blocking",
    status: "satisfied",
    reason: "The captured verification exit code is 0.",
    requiredWhen: "task.allowsMutation == true",
    requiredEvidence: ["verification_exit_code", "verification_output"],
    evidenceRefs: ["verification_exit_code", "verification_output"],
    requiredAuthority: "A0",
    profile: { id: "software-completion-v0", version: "0" },
    ...overrides
  };
}

function inputs(overrides: Partial<RunInputs> = {}): RunInputs {
  return {
    runId: "binding-run",
    taskText: "Fix a bug.",
    finalAnswer: "Changed src/fix.ts and ran npm test.",
    gitStatus: " M src/fix.ts\n",
    gitDiff: "diff --git a/src/fix.ts b/src/fix.ts\n",
    changedFilesText: "src/fix.ts\n",
    verificationCommand: "npm test\n",
    verificationOutput: "All tests passed\n",
    verificationExitCode: "0\n",
    taskAllowsMutation: true,
    ...overrides
  };
}

describe("evidence binding", () => {
  it("binds required evidence with sufficient authority", async () => {
    const registry = await buildEvidenceRegistry(inputs());
    const result = bindEvidenceToCompiledObligations([compiled()], registry);

    expect(result.bindings).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed_if_required",
        requiredEvidenceKind: "verification_exit_code",
        evidenceId: "verification_exit_code",
        bindingStatus: "bound",
        authority: "A0",
        requiredAuthority: "A0"
      })
    );
    expect(result.proofGaps).toEqual([]);
  });

  it("records a missing binding and proof gap when required evidence is absent", async () => {
    const registry = await buildEvidenceRegistry(inputs({ verificationExitCode: undefined }));
    const result = bindEvidenceToCompiledObligations([compiled()], registry);

    expect(result.bindings).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed_if_required",
        requiredEvidenceKind: "verification_exit_code",
        bindingStatus: "missing",
        proofGap: expect.objectContaining({
          kind: "missing_evidence"
        })
      })
    );
    expect(result.proofGaps).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed_if_required",
        kind: "missing_evidence",
        requiredEvidenceKind: "verification_exit_code"
      })
    );
  });

  it("records untrusted evidence and does not treat it as a valid blocking proof", async () => {
    const registry = await buildEvidenceRegistry(inputs());
    const verificationExitCode = registry.items.find((item) => item.id === "verification_exit_code");

    if (!verificationExitCode) {
      throw new Error("test setup failed");
    }

    verificationExitCode.authority = "A4";

    const result = bindEvidenceToCompiledObligations([compiled()], registry);

    expect(result.bindings).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed_if_required",
        requiredEvidenceKind: "verification_exit_code",
        evidenceId: "verification_exit_code",
        bindingStatus: "untrusted",
        authority: "A4",
        proofGap: expect.objectContaining({
          kind: "untrusted_evidence"
        })
      })
    );
    expect(result.proofGaps).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed_if_required",
        kind: "untrusted_evidence"
      })
    );
  });
});
