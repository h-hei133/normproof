/**
 * Write gate contract: the wire shape a host agent's `PreToolUse` hook expects back.
 *
 * The gate decides whether a proposed write may execute. `AGENTS.md` places this on the Host Adapter
 * Surface, so the decision projects norm evaluation outward and never produces proof truth — the
 * Proof Kernel remains the only owner of obligation closure, and continuous integration re-judges
 * independently.
 *
 * The wire is the shared subset documented in `docs/product-direction/checkpoint-architecture.md`:
 * `hookSpecificOutput.permissionDecision` with `permissionDecisionReason`, identical on Codex and
 * Claude Code. `continue: false` is deliberately never emitted — Codex rejects it on this event with
 * `PreToolUse hook returned unsupported continue:false`, so using it would make the gate silently
 * host-specific.
 */

/**
 * A `PreToolUse` payload as delivered on stdin.
 *
 * Only the fields the gate reads are declared, and every one is host-reported. `AGENTS.md` places
 * host claims at A4, so nothing here is proof input: the gate reads what the agent is *about* to do
 * in order to deny it, which is a different question from what the workspace can prove.
 *
 * Unknown fields are ignored rather than rejected. A host that grows a field must not break the gate.
 */
export type WriteGateHookPayload = {
  hook_event_name?: unknown;
  cwd?: unknown;
  tool_name?: unknown;
  tool_input?: unknown;
};

/**
 * The proposed write, as the gate understands it.
 *
 * `path` is whatever the host reported, unresolved — resolution against the workspace happens in the
 * adapter, which owns containment. `content` is present only when the host supplies it; a tool that
 * edits without sending full content yields a write the content rules cannot judge, and the gate says
 * so rather than guessing.
 */
export type ProposedWrite = {
  toolName: string;
  path: string;
  content: string | undefined;
  operation?: "delete";
};

export type ParsedWriteGateHookPayload = {
  cwd: string | undefined;
  /** Absent when the payload names no file write the gate can judge. */
  write: ProposedWrite | undefined;
  writes?: readonly ProposedWrite[];
  /** Present when a supported write tool carried a malformed or oversized payload. */
  error?: string;
};

export type WriteGateFacts = {
  /** Workspace-relative path of the proposed write, POSIX-separated. */
  relativePath: string;
  /** Module specifiers the proposed content declares, already resolved to workspace-relative paths. */
  declaredImports: readonly string[];
  /**
   * How many files matching a `directoryCeiling` rule's pattern already exist, keyed by rule id.
   *
   * Supplied by the adapter because counting is a workspace read. An absent applicable count on a
   * new file leaves the result unknown; it is not zero or a known non-violation.
   */
  directoryCounts: Readonly<Record<string, number>>;
  /** True when the write creates a file that does not yet exist. */
  isNewFile: boolean;
  /**
   * How many function-like names the proposed content declares, or `undefined` when the host sent no
   * content to count.
   *
   * Absent is not zero, for the same reason an absent directory count is not zero: a tool that edits
   * without reporting full content leaves the gate unable to decide, and a gate that read absence as
   * compliance would pass exactly the writes it cannot see.
   */
  declaredFunctionCount?: number;
  declaredFunctionNames?: readonly string[];
  removing?: boolean;
  missingCounterparts?: ReadonlyMap<string, string>;
};

export const WRITE_GATE_MAX_CONTENT_BYTES = 1024 * 1024;
export const WRITE_GATE_MAX_BATCH_BYTES = 8 * WRITE_GATE_MAX_CONTENT_BYTES;
export const WRITE_GATE_MAX_TARGETS = 128;

/**
 * Tool names that create or replace file content across the supported hosts.
 *
 * A tool absent from this list is not judged. That is deliberate: the alternative is guessing which
 * argument of an unknown tool is a path, and a gate that guesses denies writes the author never made.
 * Coverage is a function of this list, and widening it is a decision rather than a default.
 */
const WRITE_TOOL_NAMES: readonly string[] = ["Write", "Edit"];

/** Payload keys hosts use for the target path, in the order they are tried. */
const PATH_KEYS: readonly string[] = ["file_path", "path", "notebook_path", "filePath"];

/** Only an explicit whole-file replacement is content the gate can judge. */
const CONTENT_KEYS: readonly string[] = ["content"];

/** Explicit multiple-target inputs do not identify one write this seam can judge. */
const MULTIPLE_TARGET_KEYS: readonly string[] = ["files", "targets", "operations"];

/** Partial operations must not use an accompanying content field as a decoy. */
const PARTIAL_INPUT_KEYS: readonly string[] = [
  "edits", "oldText", "newText", "old_string", "new_string", "replaceAll", "replace_all",
  "new_source", "text"
];

function hasMultipleWriteTargets(input: Record<string, unknown>, path: string): boolean {
  if (MULTIPLE_TARGET_KEYS.some(key => key in input)) return true;
  if (!Array.isArray(input.edits)) return false;
  for (const edit of input.edits) {
    if (edit === null || typeof edit !== "object" || Array.isArray(edit)) continue;
    const operation = edit as Record<string, unknown>;
    if (MULTIPLE_TARGET_KEYS.some(key => key in operation)) return true;
    // A pathless edit inherits the outer target. Explicit paths must all name that exact target;
    // this boundary does not infer equivalence between different host path spellings.
    if (PATH_KEYS.some(key => key in operation && operation[key] !== path)) return true;
  }
  return false;
}

function readNonEmptyString(source: Record<string, unknown>, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return undefined;
}

function readOptionalString(source: Record<string, unknown>, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string") return value;
  }
  return undefined;
}

export function parsePreparedWrites(value: unknown): readonly ProposedWrite[] | undefined {
  if (!Array.isArray(value) || value.length === 0 || value.length > WRITE_GATE_MAX_TARGETS) return undefined;
  const writes: ProposedWrite[] = [];
  const paths = new Set<string>();
  let bytes = 0;
  for (const entry of value) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry) ||
        Object.keys(entry).some(key => key !== "path" && key !== "content")) return undefined;
    const { path, content } = entry as Record<string, unknown>;
    if (typeof path !== "string" || path.length === 0 || path.length > 1024 || /[\0\r\n]/.test(path) ||
        paths.has(path) || (content !== null && typeof content !== "string")) return undefined;
    const size = content === null ? 0 : Buffer.byteLength(content);
    bytes += size;
    if (size > WRITE_GATE_MAX_CONTENT_BYTES || bytes > WRITE_GATE_MAX_BATCH_BYTES) return undefined;
    paths.add(path);
    writes.push({ toolName: "apply_patch", path, content: content ?? undefined, ...(content === null ? { operation: "delete" } : {}) });
  }
  return writes;
}

/**
 * Reads the fields the gate needs from an untyped hook payload.
 *
 * A payload that cannot be understood produces no write, and the caller allows. This direction is the
 * same one the completion gate takes and rests on the same reasoning: the gate is a fast path whose
 * authority is bounded by CI, so failing to understand a payload must not become a denial the author
 * cannot explain.
 */
export function parseWriteGateHookPayload(value: unknown): ParsedWriteGateHookPayload {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { cwd: undefined, write: undefined };
  }
  const payload = value as WriteGateHookPayload;
  const cwd = typeof payload.cwd === "string" && payload.cwd.length > 0 ? payload.cwd : undefined;

  const toolName = typeof payload.tool_name === "string" ? payload.tool_name : "";
  if (toolName === "apply_patch" && payload.tool_input !== null && typeof payload.tool_input === "object") {
    const raw = (payload.tool_input as Record<string, unknown>).prepared_writes;
    if (raw === undefined) return { cwd, write: undefined };
    const writes = parsePreparedWrites(raw);
    if (writes !== undefined) return { cwd, write: undefined, writes };
    return {
      cwd,
      write: undefined,
      error: `The proposed apply_patch payload is invalid or exceeds write-gate limits (${WRITE_GATE_MAX_TARGETS} targets / ${WRITE_GATE_MAX_BATCH_BYTES / (1024 * 1024)} MiB).`
    };
  }
  if (!WRITE_TOOL_NAMES.includes(toolName)) return { cwd, write: undefined };

  const toolInput = payload.tool_input;
  if (toolInput === null || typeof toolInput !== "object" || Array.isArray(toolInput)) {
    return { cwd, write: undefined };
  }
  const input = toolInput as Record<string, unknown>;
  const path = readNonEmptyString(input, PATH_KEYS);
  if (path === undefined) return { cwd, write: undefined };
  if (hasMultipleWriteTargets(input, path)) return { cwd, write: undefined };

  const content = PARTIAL_INPUT_KEYS.some(key => key in input)
    ? undefined
    : readOptionalString(input, CONTENT_KEYS);
  return { cwd, write: { toolName, path, content } };
}

/**
 * What the gate decided about a proposed write.
 *
 * - `allow`: the write may proceed. Either no rule fired, or the gate declined to act.
 * - `deny`: a rule fired; the reason carries the obligation and the repair back to the agent.
 */
export type WriteGateDecision =
  | { decision: "allow"; reasonCode: WriteGateAllowReason; guidance?: string }
  | { decision: "allow_with_advisory"; reasonCode: "advisory"; reason: string }
  | { decision: "deny"; reason: string };

/**
 * Why the gate allowed a write. Every non-denying outcome is named, so "the gate did nothing" is
 * never indistinguishable from "the gate approved".
 */
export type WriteGateAllowReason =
  /** Every rule that applied to this write holds. */
  | "no_violation"
  /** The payload named no write this gate judges. */
  | "not_a_judged_write"
  /** No gate configuration was found for this workspace. */
  | "not_configured"
  /** The gate could not reach a decision. Reported, not enforced. */
  | "could_not_decide";

/**
 * The wire body written to stdout.
 *
 * An allow decision emits nothing: silence falls through to the host's normal approval flow rather
 * than granting permission the gate has no standing to grant. That property is what makes this
 * surface fail-closed-compatible, and it is why the allow branch has no wire shape at all.
 */
export type WriteGateHookOutput = {
  hookSpecificOutput: {
    hookEventName: "PreToolUse";
    permissionDecision: "deny";
    permissionDecisionReason: string;
  } | { hookEventName: "PreToolUse"; additionalContext: string };
};

export function buildWriteGateHookOutput(decision: WriteGateDecision): WriteGateHookOutput | undefined {
  if (decision.decision === "allow_with_advisory" || (decision.decision === "allow" && decision.guidance)) {
    const additionalContext = decision.decision === "allow_with_advisory" ? decision.reason : decision.guidance!;
    return { hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext } };
  }
  return decision.decision === "deny"
    ? {
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: decision.reason
        }
      }
    : undefined;
}

/** Explicit adapter result, requested separately from the default host permission response. */
export type WriteGateResultOutput = {
  decision: "allow" | "block" | "allow_with_advisory";
  reasonCode: WriteGateAllowReason | "violation" | "advisory";
  reason: string;
  additionalContext?: string;
};

const ALLOW_REASONS: Readonly<Record<WriteGateAllowReason, string>> = {
  no_violation: "The applicable write rules found no violation.",
  not_a_judged_write: "The payload does not identify a supported write.",
  not_configured: "No write rules are configured for this workspace.",
  could_not_decide: "The write gate could not reach a decision."
};

export function buildWriteGateResultOutput(decision: WriteGateDecision): WriteGateResultOutput {
  if (decision.decision === "deny") return { decision: "block", reasonCode: "violation", reason: decision.reason };
  if (decision.decision === "allow_with_advisory") {
    return { decision: "allow_with_advisory", reasonCode: "advisory", reason: decision.reason, additionalContext: decision.reason };
  }
  return { decision: "allow", reasonCode: decision.reasonCode,
    reason: decision.guidance ?? ALLOW_REASONS[decision.reasonCode],
    ...(decision.guidance ? { additionalContext: decision.guidance } : {}) };
}
