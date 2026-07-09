import { parseJsonContractText } from "../common.js";
import {
  validateCheckpointPacket,
  validateCompletionClaim,
  validateFinalProofSummary,
  validateGateResult,
  validateObservationPacket,
  validateRepairPacket,
  validateRepairResult,
  validateTaskPacket,
  validateVerificationResult
} from "./validators.js";

export function parseTaskPacketText(text: string) {
  return validateTaskPacket(parseJsonContractText(text, "TaskPacket"));
}

export function parseCheckpointPacketText(text: string) {
  return validateCheckpointPacket(parseJsonContractText(text, "CheckpointPacket"));
}

export function parseObservationPacketText(text: string) {
  return validateObservationPacket(parseJsonContractText(text, "ObservationPacket"));
}

export function parseVerificationResultText(text: string) {
  return validateVerificationResult(parseJsonContractText(text, "VerificationResult"));
}

export function parseGateResultText(text: string) {
  return validateGateResult(parseJsonContractText(text, "GateResult"));
}

export function parseRepairPacketText(text: string) {
  return validateRepairPacket(parseJsonContractText(text, "RepairPacket"));
}

export function parseRepairResultText(text: string) {
  return validateRepairResult(parseJsonContractText(text, "RepairResult"));
}

export function parseCompletionClaimText(text: string) {
  return validateCompletionClaim(parseJsonContractText(text, "CompletionClaim"));
}

export function parseFinalProofSummaryText(text: string) {
  return validateFinalProofSummary(parseJsonContractText(text, "FinalProofSummary"));
}
