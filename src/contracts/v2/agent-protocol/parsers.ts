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
  return validateTaskPacket(JSON.parse(text));
}

export function parseCheckpointPacketText(text: string) {
  return validateCheckpointPacket(JSON.parse(text));
}

export function parseObservationPacketText(text: string) {
  return validateObservationPacket(JSON.parse(text));
}

export function parseVerificationResultText(text: string) {
  return validateVerificationResult(JSON.parse(text));
}

export function parseGateResultText(text: string) {
  return validateGateResult(JSON.parse(text));
}

export function parseRepairPacketText(text: string) {
  return validateRepairPacket(JSON.parse(text));
}

export function parseRepairResultText(text: string) {
  return validateRepairResult(JSON.parse(text));
}

export function parseCompletionClaimText(text: string) {
  return validateCompletionClaim(JSON.parse(text));
}

export function parseFinalProofSummaryText(text: string) {
  return validateFinalProofSummary(JSON.parse(text));
}
