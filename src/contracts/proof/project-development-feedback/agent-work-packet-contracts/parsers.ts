import {
  validateAgentPromptProjection,
  validateAgentWorkPacket,
  validateAgentWorkPacketInput,
  validateAgentWorkPacketPolicy
} from "./validators.js";

export function parseAgentWorkPacketPolicyText(text: string) {
  return validateAgentWorkPacketPolicy(JSON.parse(text));
}

export function parseAgentWorkPacketInputText(text: string) {
  return validateAgentWorkPacketInput(JSON.parse(text));
}

export function parseAgentWorkPacketText(text: string) {
  return validateAgentWorkPacket(JSON.parse(text));
}

export function parseAgentPromptProjectionText(text: string) {
  return validateAgentPromptProjection(JSON.parse(text));
}
