import type { EvidenceAuthority, VerdictStatus, EvidenceLimits, EvidenceMap } from "../base/types.js";
import { EVIDENCE_FAILURE_CAUSES, classifyEvidenceFailure, type EvidenceFailureCause } from "../proof/obligation-expression.js";
import { createHash } from "node:crypto";
import { canonicalJsonText } from "../../utils/canonical-json.js";

export const EVIDENCE_ENVELOPE_VERSION = "1";
export const EVIDENCE_LIMIT_NAMES = [
  "maxFileBytes", "maxPaths", "maxRecords", "maxGraphEdges",
  "maxGraphHoles", "maxGraphListingBytes", "maxGraphSourceBytes", "maxGraphSpecifierBytes",
  "maxDirectoryEntries", "maxPendingDirectories", "maxDirectoryDepth", "maxPathBytes",
  "expressionMaxGraphEdges", "expressionMaxSetMembers", "expressionMaxGraphSteps"
] as const;

export type EvidenceCapture = {
  path: string;
  sourceKind: string;
  collector: {
    id: string; version: string;
    parser?: { name: string; version: string; dependencyVersion: string; lockfileHash: string };
    bundle?: { name: string; version: string; collectorVersion: string };
  };
  authority: EvidenceAuthority;
  status: "present" | EvidenceFailureCause;
  /** Captured file bytes, or canonical synthesized artifact bytes. */
  artifactHash: string | null;
  /** Sorted source paths and byte hashes observed during this capture. */
  sourceSnapshot: string;
  limits: EvidenceLimits;
};

export type EvidenceCaptureMetadata = {
  workspace: string;
  sourceSnapshot: string;
  manifestHash: string;
  captures: Record<string, EvidenceCapture>;
};

export type EvidenceEnvelope = EvidenceCaptureMetadata & {
  version: typeof EVIDENCE_ENVELOPE_VERSION;
  runId: string;
  profile: { id: string; version: string; hash: string };
  captureFailures: { evidenceId: string; cause: EvidenceFailureCause }[];
  verdictStatus: VerdictStatus;
  /** Evidence artifacts only; excludes this ledger and timestamped diagnostic output. */
  artifactHashes: Record<string, string>;
};

const HASH = /^sha256:[a-f0-9]{64}$/;

/** Projects attributed collection and an existing verdict without evaluating an obligation. */
export function createEvidenceEnvelope(
  capture: EvidenceCaptureMetadata,
  runId: string,
  profile: { id: string; version: string },
  verdictStatus: VerdictStatus,
  evidences: EvidenceMap,
  authorities: Readonly<Record<string, EvidenceAuthority>> | undefined
): EvidenceEnvelope {
  const entries = Object.entries(capture.captures).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  if (entries.length !== Object.keys(evidences).length) throw new Error("evidence capture identity mismatch");
  for (const [id, item] of entries) {
    const pointer = evidences[id];
    const status = pointer?.error === undefined ? pointer?.present ? "present" : "missing" : classifyEvidenceFailure(pointer.error);
    if (!pointer || pointer.id !== id || pointer.path !== item.path || (pointer.hash ?? null) !== item.artifactHash ||
        status !== item.status || authorities?.[id] !== item.authority) throw new Error("evidence capture binding mismatch");
  }
  const envelope: EvidenceEnvelope = {
    ...capture,
    captures: Object.fromEntries(entries),
    version: EVIDENCE_ENVELOPE_VERSION,
    runId,
    profile: { id: profile.id, version: profile.version, hash: `sha256:${createHash("sha256").update(canonicalJsonText(profile)).digest("hex")}` },
    captureFailures: entries.flatMap(([evidenceId, item]) =>
      item.status === "present" ? [] : [{ evidenceId, cause: item.status }]),
    verdictStatus,
    artifactHashes: Object.fromEntries(entries.flatMap(([id, item]) =>
      item.artifactHash === null ? [] : [[id, item.artifactHash]]))
  };
  if (validateEvidenceEnvelope(envelope).length > 0) throw new Error("invalid evidence envelope");
  return envelope;
}

/** Closed, metadata-only validation at the durable ledger boundary. */
export function validateEvidenceEnvelope(value: unknown): string[] {
  const errors: string[] = [];
  const object = (raw: unknown, path: string, keys?: readonly string[]): Record<string, unknown> => {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      errors.push(`${path} must be an object`);
      return {};
    }
    const record = raw as Record<string, unknown>;
    if (keys) {
      for (const key of Object.keys(record)) if (!keys.includes(key)) errors.push(`${path}.${key} is unexpected`);
      for (const key of keys) if (!(key in record)) errors.push(`${path}.${key} is required`);
    }
    return record;
  };
  const string = (raw: unknown, path: string) => {
    if (typeof raw !== "string" || raw.length === 0 || raw.length > 4096) errors.push(`${path} must be a bounded string`);
  };
  const hash = (raw: unknown, path: string) => {
    if (typeof raw !== "string" || !HASH.test(raw)) errors.push(`${path} must be a sha256 hash`);
  };
  const envelope = object(value, "evidenceEnvelope", [
    "version", "runId", "workspace", "sourceSnapshot", "manifestHash", "profile", "captures",
    "captureFailures", "verdictStatus", "artifactHashes"
  ]);
  if (envelope.version !== EVIDENCE_ENVELOPE_VERSION) errors.push("evidenceEnvelope.version must be 1");
  string(envelope.runId, "runId");
  string(envelope.workspace, "workspace");
  if (typeof envelope.workspace === "string" && /^(?:[/\\]|[A-Za-z]:)/.test(envelope.workspace)) errors.push("workspace must be relative");
  hash(envelope.sourceSnapshot, "sourceSnapshot");
  hash(envelope.manifestHash, "manifestHash");
  const profile = object(envelope.profile, "profile", ["id", "version", "hash"]);
  string(profile.id, "profile.id");
  string(profile.version, "profile.version");
  hash(profile.hash, "profile.hash");
  if (!["proven", "partial", "not_proven", "failed"].includes(String(envelope.verdictStatus))) errors.push("invalid verdictStatus");
  const captures = object(envelope.captures, "captures");
  const hashes = object(envelope.artifactHashes, "artifactHashes");
  if (Object.keys(captures).length > 256) errors.push("too many captures");
  const expectedFailures: { evidenceId: string; cause: string }[] = [];
  for (const [id, raw] of Object.entries(captures).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    string(id, "evidenceId");
    const capture = object(raw, `captures.${id}`, ["path", "sourceKind", "collector", "authority", "status", "artifactHash", "sourceSnapshot", "limits"]);
    string(capture.path, "capture.path");
    if (typeof capture.path === "string" && (/^(?:[/\\]|[A-Za-z]:)/.test(capture.path) || capture.path.split(/[/\\]/).includes(".."))) errors.push("capture.path must be contained and relative");
    if (!["file", "file-set", "module-graph", "module-functions", "baseline", "record-projection"].includes(String(capture.sourceKind))) errors.push("invalid sourceKind");
    const collectorRaw = object(capture.collector, "collector");
    const astCollector = ["2", "3"].includes(String(collectorRaw.version)) && ["module-graph", "module-functions"].includes(String(capture.sourceKind));
    const collector = object(capture.collector, "collector", astCollector ? ["id", "version", "parser", "bundle"] : ["id", "version"]);
    if (astCollector) {
      const parser = object(collector.parser, "parser", ["name", "version", "dependencyVersion", "lockfileHash"]);
      if (parser.name !== "typescript" || parser.version !== parser.dependencyVersion ||
          typeof parser.version !== "string" || !/^\d+\.\d+\.\d+$/.test(parser.version)) errors.push("invalid parser identity");
      hash(parser.lockfileHash, "parser.lockfileHash");
      const bundle = object(collector.bundle, "bundle", ["name", "version", "collectorVersion"]);
      if (bundle.name !== "normproof" || bundle.collectorVersion !== collector.version) errors.push("invalid bundle identity");
      string(bundle.version, "bundle.version");
    }
    string(collector.id, "collector.id");
    string(collector.version, "collector.version");
    if (!["A0", "A1", "A2", "A3", "A4"].includes(String(capture.authority))) errors.push("invalid capture authority");
    if (capture.status !== "present") {
      if (!(EVIDENCE_FAILURE_CAUSES as readonly unknown[]).includes(capture.status)) errors.push("invalid capture status");
      expectedFailures.push({ evidenceId: id, cause: String(capture.status) });
    }
    if (capture.artifactHash !== null) hash(capture.artifactHash, "artifactHash");
    if (capture.status === "present" && capture.artifactHash === null) errors.push("present capture requires artifactHash");
    if (capture.artifactHash !== null && hashes[id] !== capture.artifactHash) errors.push("artifact hash binding mismatch");
    if (capture.artifactHash === null && Object.hasOwn(hashes, id)) errors.push("uncaptured artifact must not have a hash");
    hash(capture.sourceSnapshot, "capture.sourceSnapshot");
    for (const [name, limit] of Object.entries(object(capture.limits, "limits"))) {
      const minimum = name === "maxFileBytes" || name === "maxRecords" ? 1 : 0;
      if (!(EVIDENCE_LIMIT_NAMES as readonly string[]).includes(name) || !Number.isSafeInteger(limit) || (limit as number) < minimum) errors.push("invalid evidence limit");
    }
  }
  for (const id of Object.keys(hashes)) if (!Object.hasOwn(captures, id)) errors.push("foreign artifact hash");
  if (errors.length === 0) {
    const snapshots = Object.fromEntries(Object.entries(captures).map(([id, raw]) => [id, (raw as EvidenceCapture).sourceSnapshot]));
    const snapshot = `sha256:${createHash("sha256").update(canonicalJsonText(snapshots)).digest("hex")}`;
    if (snapshot !== envelope.sourceSnapshot) errors.push("source snapshot binding mismatch");
  }
  if (!Array.isArray(envelope.captureFailures) || envelope.captureFailures.length !== expectedFailures.length) {
    errors.push("captureFailures must exactly match captures in evidence id order");
  } else {
    envelope.captureFailures.forEach((raw, index) => {
      const failure = object(raw, "captureFailure", ["evidenceId", "cause"]);
      if (failure.evidenceId !== expectedFailures[index]?.evidenceId || failure.cause !== expectedFailures[index]?.cause) errors.push("capture failure binding mismatch");
    });
  }
  return errors;
}
