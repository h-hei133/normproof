import { readFile, rm, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import {
  deriveGateDecisionIdentityFromCanonical,
  deriveGateEquivalenceFingerprint,
  deriveRepairControlLoopId,
  deriveRoundStorageId,
  deriveSubstantiveProgressFingerprint,
  deriveWorkspaceDeltaContextHash,
  deriveTrustedGateDecision,
  hasSubstantiveGateProgress,
  validateGateSemanticSnapshot
} from "../../../src/runtime/repair-control/identity.js";
import {
  hashRepairControlPolicy,
  REPAIR_CONTROL_POLICY_CEILINGS,
  validateRepairControlPolicy,
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";
import type { GateDecisionIdentityInput } from "../../../src/runtime/repair-control/identity.js";
import { createEquivalentGateDecision, createRepairControlFixture } from "./fixture.js";

const roots: string[] = [];
const policy: RepairControlPolicy = {
  maximumRounds: 3,
  maximumElapsedMs: 60_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 2,
  maximumConsecutiveNoProgressRounds: 2,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never"
};

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("repair control policy and identities", () => {
  it("validates immutable bounded policy and rejects unsafe values", () => {
    expect(validateRepairControlPolicy(policy)).toEqual(policy);
    for (const key of Object.keys(REPAIR_CONTROL_POLICY_CEILINGS) as Array<keyof typeof REPAIR_CONTROL_POLICY_CEILINGS>) {
      expect(() => validateRepairControlPolicy({ ...policy, [key]: 0 }), key).toThrow();
      expect(
        () => validateRepairControlPolicy({
          ...policy,
          [key]: REPAIR_CONTROL_POLICY_CEILINGS[key] + 1
        }),
        key
      ).toThrow();
      expect(hashRepairControlPolicy({ ...policy, [key]: policy[key] + 1 }), key).not.toBe(
        hashRepairControlPolicy(policy)
      );
    }
    for (const invalid of [
      { ...policy, maximumElapsedMs: Number.POSITIVE_INFINITY },
      { ...policy, approvalBoundary: "invalid" },
      { ...policy, extra: true }
    ]) {
      expect(() => validateRepairControlPolicy(invalid)).toThrow();
    }
    expect(hashRepairControlPolicy(policy)).toBe(hashRepairControlPolicy({ ...policy }));
  });

  it("derives deterministic loop and storage identities bound to policy and Gate decision", () => {
    const base = {
      runId: "run_identity",
      initialGateId: "gate_identity",
      initialGateDecisionId: `gate_decision_${"a".repeat(64)}`,
      policy
    };
    const first = deriveRepairControlLoopId(base);
    expect(deriveRepairControlLoopId({ ...base })).toBe(first);
    expect(
      deriveRepairControlLoopId({ ...base, policy: { ...policy, maximumRounds: 4 } })
    ).not.toBe(first);
    expect(
      deriveRepairControlLoopId({
        ...base,
        initialGateDecisionId: `gate_decision_${"b".repeat(64)}`
      })
    ).not.toBe(first);
    expect(deriveRoundStorageId(first, 1)).toBe(deriveRoundStorageId(first, 1));
    expect(deriveRoundStorageId(first, 2)).not.toBe(deriveRoundStorageId(first, 1));
  });

  it("recomputes trusted Gate decision identity with stable verification ordering", async () => {
    const fixture = await createRepairControlFixture("run_gate_identity");
    roots.push(fixture.workspace);
    const first = fixture.decision.decisionId;
    const meta = JSON.parse(await readFile(fixture.gate.metaPath, "utf8")) as {
      selectedVerificationRecordIds: string[];
    };
    await writeFile(
      fixture.gate.metaPath,
      `${JSON.stringify(
        { ...meta, selectedVerificationRecordIds: [...meta.selectedVerificationRecordIds].reverse() },
        null,
        2
      )}\n`
    );
    const reordered = await deriveTrustedGateDecision({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      gateId: fixture.decision.gateId
    });
    expect(reordered.status).toBe("ok");
    if (reordered.status !== "ok") return;
    expect(reordered.decision.decisionId).toBe(first);

    const changed = await createRepairControlFixture("run_gate_identity_changed");
    roots.push(changed.workspace);
    expect(changed.decision.decisionId).not.toBe(first);
    expect(changed.decision.gateId).not.toBe(fixture.decision.gateId);
    expect(changed.decision.equivalenceFingerprint).toBe(
      fixture.decision.equivalenceFingerprint
    );
  });

  it("treats equivalent decisions across different Gate and checkpoint identities as repeated semantics", async () => {
    const fixture = await createRepairControlFixture("run_gate_semantic_repeat");
    roots.push(fixture.workspace);
    const equivalent = await createEquivalentGateDecision({
      workspace: fixture.workspace,
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      gateId: "gate_semantic_repeat_next"
    });
    expect(equivalent.gateId).not.toBe(fixture.decision.gateId);
    expect(equivalent.checkpointId).not.toBe(fixture.decision.checkpointId);
    expect(equivalent.decisionId).not.toBe(fixture.decision.decisionId);
    expect(equivalent.equivalenceFingerprint).toBe(fixture.decision.equivalenceFingerprint);
    expect(hasSubstantiveGateProgress(fixture.decision.semanticSnapshot, equivalent.semanticSnapshot)).toBe(false);
  });

  it("binds every canonical Gate decision input and ignores incidental ordering", () => {
    const revisionA = { headSha: "a".repeat(40), dirtyDiffHash: "b".repeat(64) };
    const revisionB = { headSha: "c".repeat(40), dirtyDiffHash: "d".repeat(64) };
    const base: GateDecisionIdentityInput = {
      runId: "run_bound",
      gateId: "gate_bound",
      status: "repair_required",
      checkpointId: "checkpoint_bound",
      checkpointWorkspaceRevision: revisionA,
      selectedVerificationRecordIds: ["verification_b", "verification_a"],
      selectedVerificationCommandIds: ["check_b", "check_a"],
      verificationOutcomes: [
        {
          recordId: "verification_b",
          commandId: "check_b",
          exitCode: 1,
          checkpointId: "checkpoint_bound",
          checkpointWorkspaceRevision: revisionA,
          postExecutionWorkspaceRevision: revisionA,
          stale: false
        },
        {
          recordId: "verification_a",
          commandId: "check_a",
          exitCode: 0,
          checkpointId: "checkpoint_bound",
          checkpointWorkspaceRevision: revisionA,
          postExecutionWorkspaceRevision: revisionA,
          stale: false
        }
      ],
      missingEvidenceIds: ["evidence_b", "evidence_a"],
      failedEvidenceIds: ["failed_b", "failed_a"],
      openObligationIds: ["obligation_b", "obligation_a"]
    };
    const identity = deriveGateDecisionIdentityFromCanonical(base);
    expect(
      deriveGateDecisionIdentityFromCanonical({
        ...base,
        selectedVerificationRecordIds: [...base.selectedVerificationRecordIds].reverse(),
        selectedVerificationCommandIds: [...base.selectedVerificationCommandIds].reverse(),
        verificationOutcomes: [...base.verificationOutcomes].reverse(),
        missingEvidenceIds: [...base.missingEvidenceIds].reverse(),
        failedEvidenceIds: [...base.failedEvidenceIds].reverse(),
        openObligationIds: [...base.openObligationIds].reverse()
      })
    ).toBe(identity);

    const mutations: Array<[string, GateDecisionIdentityInput]> = [
      ["run", { ...base, runId: "run_changed" }],
      ["gate", { ...base, gateId: "gate_changed" }],
      ["status", { ...base, status: "continue_allowed" }],
      ["checkpoint", { ...base, checkpointId: "checkpoint_changed" }],
      ["checkpoint revision", { ...base, checkpointWorkspaceRevision: revisionB }],
      ["record ids", { ...base, selectedVerificationRecordIds: ["verification_a"] }],
      ["command ids", { ...base, selectedVerificationCommandIds: ["check_a"] }],
      ["verification outcome", { ...base, verificationOutcomes: [{ ...base.verificationOutcomes[0]!, exitCode: 2 }, base.verificationOutcomes[1]!] }],
      ["verification checkpoint", { ...base, verificationOutcomes: [{ ...base.verificationOutcomes[0]!, checkpointId: "checkpoint_changed" }, base.verificationOutcomes[1]!] }],
      ["verification checkpoint revision", { ...base, verificationOutcomes: [{ ...base.verificationOutcomes[0]!, checkpointWorkspaceRevision: revisionB }, base.verificationOutcomes[1]!] }],
      ["verification post revision", { ...base, verificationOutcomes: [{ ...base.verificationOutcomes[0]!, postExecutionWorkspaceRevision: revisionB }, base.verificationOutcomes[1]!] }],
      ["verification stale", { ...base, verificationOutcomes: [{ ...base.verificationOutcomes[0]!, stale: true }, base.verificationOutcomes[1]!] }],
      ["missing evidence", { ...base, missingEvidenceIds: ["evidence_a"] }],
      ["failed evidence", { ...base, failedEvidenceIds: ["failed_a"] }],
      ["open obligation", { ...base, openObligationIds: ["obligation_a"] }]
    ];
    for (const [name, changed] of mutations) {
      expect(deriveGateDecisionIdentityFromCanonical(changed), name).not.toBe(identity);
    }
  });

  it("separates canonical Gate identity from semantic equivalence and substantive progress", () => {
    const base = {
      status: "repair_required",
      openObligationIds: ["obligation_a", "obligation_b"],
      missingEvidenceIds: ["evidence_a"],
      failedEvidenceIds: ["evidence_failed"],
      failedVerificationOutcomes: [{ commandId: "check_a", exitCode: 1 }]
    };
    expect(deriveGateEquivalenceFingerprint(base)).toBe(
      deriveGateEquivalenceFingerprint({ ...base })
    );
    expect(
      deriveGateEquivalenceFingerprint({
        ...base,
        openObligationIds: [...base.openObligationIds].reverse()
      })
    ).toBe(deriveGateEquivalenceFingerprint(base));
    expect(deriveSubstantiveProgressFingerprint(base)).not.toBe(
      deriveGateEquivalenceFingerprint(base)
    );
    expect(hasSubstantiveGateProgress(base, base)).toBe(false);
    expect(
      hasSubstantiveGateProgress(base, { ...base, openObligationIds: ["obligation_a"] })
    ).toBe(true);
    expect(
      hasSubstantiveGateProgress(base, { ...base, missingEvidenceIds: [] })
    ).toBe(true);
    expect(
      hasSubstantiveGateProgress(base, { ...base, failedEvidenceIds: [] })
    ).toBe(true);
    expect(
      hasSubstantiveGateProgress(base, { ...base, failedVerificationOutcomes: [] })
    ).toBe(true);
    expect(
      hasSubstantiveGateProgress(base, { ...base, status: "continue_allowed" })
    ).toBe(true);
    expect(
      hasSubstantiveGateProgress(base, {
        ...base,
        openObligationIds: ["obligation_a"],
        missingEvidenceIds: ["evidence_new"]
      })
    ).toBe(false);
    expect(
      hasSubstantiveGateProgress(base, {
        ...base,
        failedVerificationOutcomes: [{ commandId: "check_b", exitCode: 1 }]
      })
    ).toBe(false);
    expect(() => validateGateSemanticSnapshot({ ...base, gateId: "gate_incidental" })).toThrow();
    expect(
      deriveWorkspaceDeltaContextHash({
        source: { headSha: "a", dirtyDiffHash: "c" },
        resulting: { headSha: "a", dirtyDiffHash: "d" }
      })
    ).not.toBe(
      deriveWorkspaceDeltaContextHash({
        source: { headSha: "a", dirtyDiffHash: "c" },
        resulting: { headSha: "a", dirtyDiffHash: "c" }
      })
    );
    expect(hasSubstantiveGateProgress(base, base)).toBe(false);
  });
});
