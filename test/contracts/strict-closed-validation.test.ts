import { describe, expect, it } from "vitest";
import {
  validateObligationExpression,
  OBLIGATION_EXPRESSION_MAX_DEPTH,
  OBLIGATION_EXPRESSION_MAX_OPERANDS
} from "../../src/contracts/proof/obligation-expression.js";
import { validateWriteRuleSet } from "../../src/contracts/hooks/write-rule-contracts.js";
import { validateEvidenceManifest } from "../../src/contracts/sidecar/evidence-manifest-contracts.js";
import {
  validateSidecarCheckInput,
  validateSidecarCheckOutput
} from "../../src/contracts/sidecar/sidecar-contracts.js";

/**
 * Strict closed validation tests for the contracts layer.
 *
 * Asserts that the contracts layer enforces strict closed validation: unknown field rejection,
 * parse-time refusal of missing required declarations, depth and operand width limits,
 * and fail-closed handling of malformed input.
 */

describe("contracts layer strict closed validation", () => {
  describe("obligation expression validation", () => {
    it("rejects unknown extra fields on every expression kind", () => {
      // present with extra field
      expect(() =>
        validateObligationExpression({
          kind: "present",
          evidenceId: "ev1",
          extraUnknownField: 123
        })
      ).toThrow();

      // compare with extra field
      expect(() =>
        validateObligationExpression({
          kind: "compare",
          left: { kind: "literal", value: 1 },
          operator: "==",
          right: { kind: "literal", value: 1 },
          extraUnknownField: "forbidden"
        })
      ).toThrow();

      // every with extra field
      expect(() =>
        validateObligationExpression({
          kind: "every",
          evidenceId: "files",
          matches: "src/**",
          extraUnknownField: true
        })
      ).toThrow();

      // groupSizeUnder with extra field
      expect(() =>
        validateObligationExpression({
          kind: "groupSizeUnder",
          evidenceId: "fn",
          ceiling: 20,
          onEmpty: "satisfied",
          extraUnknownField: []
        })
      ).toThrow();

      // acyclic with extra field
      expect(() =>
        validateObligationExpression({
          kind: "acyclic",
          evidenceId: "graph",
          extraUnknownField: "reject"
        })
      ).toThrow();
    });

    it("rejects missing required declaration fields", () => {
      // groupSizeUnder missing ceiling
      expect(() =>
        validateObligationExpression({
          kind: "groupSizeUnder",
          evidenceId: "fn",
          onEmpty: "satisfied"
        })
      ).toThrow();

      // groupSizeUnder missing onEmpty
      expect(() =>
        validateObligationExpression({
          kind: "groupSizeUnder",
          evidenceId: "fn",
          ceiling: 10
        })
      ).toThrow();

      // every missing matches
      expect(() =>
        validateObligationExpression({
          kind: "every",
          evidenceId: "files"
        })
      ).toThrow();

      // noDependency missing from or to
      expect(() =>
        validateObligationExpression({
          kind: "noDependency",
          evidenceId: "graph",
          from: "src/**"
        })
      ).toThrow();
    });

    it("rejects invalid ceiling thresholds (non-positive, non-integer, or non-finite)", () => {
      expect(() =>
        validateObligationExpression({
          kind: "groupSizeUnder",
          evidenceId: "fn",
          ceiling: 0,
          onEmpty: "satisfied"
        })
      ).toThrow();

      expect(() =>
        validateObligationExpression({
          kind: "groupSizeUnder",
          evidenceId: "fn",
          ceiling: -5,
          onEmpty: "satisfied"
        })
      ).toThrow();

      expect(() =>
        validateObligationExpression({
          kind: "groupSizeUnder",
          evidenceId: "fn",
          ceiling: 3.14,
          onEmpty: "satisfied"
        })
      ).toThrow();
    });

    it("rejects recursion deeper than OBLIGATION_EXPRESSION_MAX_DEPTH", () => {
      let deep: Record<string, unknown> = { kind: "always" };
      for (let i = 0; i < OBLIGATION_EXPRESSION_MAX_DEPTH + 1; i++) {
        deep = { kind: "not", operand: deep };
      }
      expect(() => validateObligationExpression(deep)).toThrow(/depth/i);
    });

    it("rejects combinator with operands exceeding OBLIGATION_EXPRESSION_MAX_OPERANDS", () => {
      const wideOperands = Array.from({ length: OBLIGATION_EXPRESSION_MAX_OPERANDS + 1 }, () => ({
        kind: "always"
      }));
      expect(() =>
        validateObligationExpression({
          kind: "all",
          operands: wideOperands
        })
      ).toThrow(/operands/i);
    });
  });

  describe("write rule contracts validation", () => {
    it("rejects write rules with unknown extra fields or unknown rule kinds", () => {
      expect(() =>
        validateWriteRuleSet({
          version: "0.1.0",
          rules: [
            {
              id: "rule1",
              kind: "unknown_kind",
              from: "a",
              to: "b"
            }
          ]
        })
      ).toThrow();

      expect(() =>
        validateWriteRuleSet({
          version: "0.1.0",
          rules: [
            {
              id: "rule2",
              kind: "forbiddenImport",
              from: "src/**",
              to: "adapters/**",
              unexpectedExtraField: true
            }
          ]
        })
      ).toThrow();
    });
  });

  describe("evidence manifest validation", () => {
    it("rejects evidence manifest with unknown source kinds or extra properties", () => {
      expect(() =>
        validateEvidenceManifest({
          version: "0.1.0",
          workspace: ".",
          entries: [
            {
              id: "ev1",
              source: { kind: "unsupported_kind" }
            }
          ]
        })
      ).toThrow();

      expect(() =>
        validateEvidenceManifest({
          version: "0.1.0",
          workspace: ".",
          entries: [
            {
              id: "ev2",
              source: { kind: "file", path: "src/a.ts" },
              unknownProperty: 42
            }
          ]
        })
      ).toThrow();
    });
  });

  describe("sidecar contracts validation", () => {
    it("rejects sidecar check input with unknown fields", () => {
      expect(() =>
        validateSidecarCheckInput({
          runId: "run-1",
          taskText: "test",
          taskAllowsMutation: true,
          completionClaimed: true,
          evidences: {},
          unknownField: "forbidden"
        })
      ).toThrow();
    });

    it("rejects sidecar check output with unknown fields", () => {
      expect(() =>
        validateSidecarCheckOutput({
          contract: {
            name: "normproof.sidecar.check-run",
            version: "0.22.0",
            compatibility: {
              hostNeutral: true,
              piShadowInternalsRequired: false,
              rawEvidenceContentRequired: false
            }
          },
          verdictStatus: "proven",
          artifactPaths: {
            verdict: "verdict.json",
            ledger: "ledger.json",
            enforcement: "enforcement.json",
            openObligationsSummary: "open-obligations-summary.json",
            report: "report.md",
            runTrace: "evidence/run-trace.jsonl",
            contextBundle: "context-bundle.json",
            normReviewResult: "norm-review-result.json",
            feedbackToNormProposal: "feedback-to-norm-proposal.json",
            sidecarResult: "sidecar-result.json"
          },
          contextCostTelemetry: {
            taskTextBytes: 10,
            evidencePointerCount: 0,
            evidencePointerMetadataBytes: 0,
            declaredEvidenceContentBytes: 0,
            presentEvidenceCount: 0,
            missingEvidenceCount: 0,
            openObligationCount: 0,
            failedObligationCount: 0,
            proofGapCount: 0,
            reportArtifactBytes: 0,
            ledgerArtifactBytes: 0,
            contextBundleArtifactBytes: 0,
            fullContextEstimatedBytes: 0,
            minimalContextEstimatedBytes: 0,
            omittedEstimatedBytes: 0
          },
          hostClaim: {
            completionClaimed: true,
            acceptedAsProof: false
          },
          errors: [],
          unexpectedExtraField: 123
        })
      ).toThrow();
    });
  });
});
