import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION,
  type ControlledScaffoldDryRunPacketInput,
  type ControlledScaffoldDryRunPacketResult,
  type ControlledScaffoldHostEnvelope,
  type ControlledScaffoldIntakeInput,
  type ControlledScaffoldIntakeResult,
  type ControlledScaffoldResumeActionKind,
  type ControlledScaffoldResumeInput,
  type ControlledScaffoldResumeInstruction,
  type ControlledScaffoldResumeResult,
  type ControlledScaffoldReviewHostAction,
  type ControlledScaffoldReviewSummaryInput,
  type ControlledScaffoldReviewSummaryResult
} from "../../src/contracts/index.js";

type Expect<T extends true> = T;
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2)
  ? true
  : false;
type HasKeys<T, K extends keyof T> = true;

type _IntakeEnvelopeKeys = HasKeys<
  ControlledScaffoldHostEnvelope,
  | "envelopeId"
  | "readinessResult"
  | "invocationInput"
  | "replayInput"
  | "scaffoldMode"
  | "observationBatch"
  | "scaffoldMapping"
  | "createdAt"
  | "noRuntimeProofBehavior"
>;
type _IntakeInputKeys = HasKeys<
  ControlledScaffoldIntakeInput,
  "intakeVersion" | "hostEnvelope" | "createdAt" | "noRuntimeProofBehavior"
>;
type _IntakeResultKeys = HasKeys<
  ControlledScaffoldIntakeResult,
  | "intakeVersion"
  | "status"
  | "envelopeId"
  | "scaffoldInput"
  | "intakeGateIds"
  | "openIntakeIssueIds"
  | "blockingReasons"
  | "noRuntimeProofBehavior"
>;
type _ResumeActionKind = Expect<
  Equal<
    ControlledScaffoldResumeActionKind,
    | "repair_runtime_envelope"
    | "repair_no_runtime_proof_behavior"
    | "repair_host_envelope"
    | "repair_readiness_result"
    | "repair_invocation_input"
    | "repair_replay_input"
    | "repair_observation_batch"
    | "repair_scaffold_mapping"
    | "repair_scaffold_input"
  >
>;
type _ResumeInstructionKeys = HasKeys<
  ControlledScaffoldResumeInstruction,
  | "instructionId"
  | "actionKind"
  | "sourceGateIds"
  | "compactSummary"
  | "retryAllowed"
  | "rawContentAllowed"
  | "noRuntimeProofBehavior"
>;
type _ResumeInputKeys = HasKeys<ControlledScaffoldResumeInput, "resumeVersion" | "runtimeRunResult" | "createdAt" | "noRuntimeProofBehavior">;
type _ResumeResultKeys = HasKeys<
  ControlledScaffoldResumeResult,
  | "resumeVersion"
  | "status"
  | "acceptedRuntimeRunVersion"
  | "resumeInstructionIds"
  | "instructions"
  | "resumeGateIds"
  | "openResumeIssueIds"
  | "blockingReasons"
  | "sourceRuntimeGateIds"
  | "sourceIntakeGateIds"
  | "sourceScaffoldGateIds"
  | "noRuntimeProofBehavior"
>;
type _PacketInputKeys = HasKeys<
  ControlledScaffoldDryRunPacketInput,
  "packetVersion" | "runtimeRunResult" | "resumeResult" | "packetId" | "createdAt" | "noRuntimeProofBehavior"
>;
type _PacketResultKeys = HasKeys<
  ControlledScaffoldDryRunPacketResult,
  | "packetVersion"
  | "status"
  | "packetId"
  | "acceptedRuntimeRunVersion"
  | "acceptedResumeVersion"
  | "runtimeStatus"
  | "resumeStatus"
  | "packetGateIds"
  | "openPacketIssueIds"
  | "blockingReasons"
  | "resumeInstructionIds"
  | "dryRunSummary"
  | "noRuntimeProofBehavior"
>;
type _ReviewHostAction = Expect<
  Equal<
    ControlledScaffoldReviewHostAction,
    "no_action_needed" | "show_resume_instructions" | "show_resume_blockers" | "inspect_packet_blockers"
  >
>;
type _ReviewInputKeys = HasKeys<
  ControlledScaffoldReviewSummaryInput,
  | "summaryVersion"
  | "runtimeRunResult"
  | "resumeResult"
  | "dryRunPacketResult"
  | "summaryId"
  | "createdAt"
  | "noRuntimeProofBehavior"
>;
type _ReviewResultKeys = HasKeys<
  ControlledScaffoldReviewSummaryResult,
  | "summaryVersion"
  | "status"
  | "summaryId"
  | "acceptedRuntimeRunVersion"
  | "acceptedResumeVersion"
  | "acceptedDryRunPacketVersion"
  | "runtimeStatus"
  | "resumeStatus"
  | "dryRunPacketStatus"
  | "hostAction"
  | "summaryGateIds"
  | "openSummaryIssueIds"
  | "blockingReasons"
  | "packetIssueIds"
  | "resumeInstructionIds"
  | "compactSummary"
  | "rawContentAllowed"
  | "noRuntimeProofBehavior"
>;

describe("controlled scaffold contract exports", () => {
  it("exports stable controlled scaffold versions from contracts", () => {
    expect({
      intake: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
      resume: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
      packet: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
      summary: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION
    }).toEqual({
      intake: "0.61",
      resume: "0.63",
      packet: "0.64",
      summary: "0.65"
    });
  });
});
