import type {
  RuntimeAdmissionEnvelope,
  RuntimeAdmissionEnvelopeAudit,
  RuntimeAdmissionEnvelopeInput,
  RuntimeAdmissionEnvelopePolicy,
  RuntimeAdmissionEnvelopeSummary
} from "./types.js";
import {
  validateRuntimeAdmissionEnvelope,
  validateRuntimeAdmissionEnvelopeAudit,
  validateRuntimeAdmissionEnvelopeInput,
  validateRuntimeAdmissionEnvelopePolicy,
  validateRuntimeAdmissionEnvelopeSummary
} from "./validators.js";

function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : String(error));
  }
}

export function parseRuntimeAdmissionEnvelopePolicyText(text: string): RuntimeAdmissionEnvelopePolicy {
  return validateRuntimeAdmissionEnvelopePolicy(parseJsonText(text));
}

export function parseRuntimeAdmissionEnvelopeInputText(text: string): RuntimeAdmissionEnvelopeInput {
  return validateRuntimeAdmissionEnvelopeInput(parseJsonText(text));
}

export function parseRuntimeAdmissionEnvelopeText(text: string): RuntimeAdmissionEnvelope {
  return validateRuntimeAdmissionEnvelope(parseJsonText(text));
}

export function parseRuntimeAdmissionEnvelopeSummaryText(text: string): RuntimeAdmissionEnvelopeSummary {
  return validateRuntimeAdmissionEnvelopeSummary(parseJsonText(text));
}

export function parseRuntimeAdmissionEnvelopeAuditText(text: string): RuntimeAdmissionEnvelopeAudit {
  return validateRuntimeAdmissionEnvelopeAudit(parseJsonText(text));
}
