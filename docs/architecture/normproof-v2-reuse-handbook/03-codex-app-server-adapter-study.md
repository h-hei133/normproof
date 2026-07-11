# Codex App Server Adapter Study

## 1. Why Codex is relevant

NormProof is not a coding agent, but Codex is an important host agent for the v2 product. The relevant reuse surface is therefore not the Codex planning loop, model orchestration, or internal proof assumptions.

The relevant surface is:

```text
codex app-server
```

It provides a structured, versioned process interface that can support a high-quality Codex-specific adapter.

## 2. Appropriate integration boundary

```text
NormProof canonical packets
        ↓
CodexAgentAdapter
        ↓ JSONL / JSON-RPC
codex app-server
        ↓ structured notifications
CodexAgentAdapter
        ↓ normalized claim/process events
NormProof runtime
```

The adapter belongs to the host boundary. It must not be imported by the proof kernel.

## 3. Useful App Server capabilities

### Structured transport

The default App Server transport is newline-delimited JSON over stdio. This matches NormProof's terminal-first local process model better than screen scraping.

### Generated schemas

Codex can generate TypeScript definitions and JSON Schema corresponding to the installed Codex version.

Recommended workflow:

```text
pin Codex release or commit
→ generate schema
→ store generated schema under adapter-owned fixtures
→ hash generated output
→ test adapter mapping against the pinned schema
```

Do not manually maintain a broad duplicate of the entire Codex protocol.

### Thread and turn lifecycle

The App Server models:

- thread;
- turn;
- item;
- initialization;
- turn start;
- item start/completion;
- turn completion;
- interruption.

NormProof may use these to improve lifecycle awareness, but a Codex turn is not a NormProof checkpoint.

### Command and file-change events

Codex can report command execution and file-edit items. These events are valuable for:

- user presentation;
- trace correlation;
- deciding when a checkpoint may be useful;
- diagnosing incomplete repair;
- recording agent-reported activity.

They remain agent-originated process records.

### Controlled input

A task packet, repair packet, or request for a completion claim can be sent as a new turn input. The canonical NormProof packet must remain stored separately from the Codex input projection.

## 4. Proposed adapter interface

```ts
interface AgentAdapter {
  start(input: AgentStartInput): Promise<AgentSessionHandle>;
  sendTask(input: CanonicalTaskDelivery): Promise<AgentDeliveryOutcome>;
  sendRepair(input: CanonicalRepairDelivery): Promise<AgentDeliveryOutcome>;
  requestRepairResult(input: RepairResultRequest): Promise<void>;
  requestCompletionClaim(input: CompletionClaimRequest): Promise<void>;
  events(): AsyncIterable<NormalizedAgentEvent>;
  interrupt(reason: string): Promise<void>;
  stop(): Promise<AgentStopOutcome>;
}
```

Codex-specific state should not leak into common proof contracts.

```ts
type NormalizedAgentEvent =
  | {
      kind: "agent-turn-started";
      trust: "process-record-only";
      provider: "codex";
      providerThreadId: string;
      providerTurnId: string;
    }
  | {
      kind: "agent-command-reported";
      trust: "claim-only";
      provider: "codex";
      argvSummary: string[];
    }
  | {
      kind: "agent-file-change-reported";
      trust: "claim-only";
      provider: "codex";
      paths: string[];
    }
  | {
      kind: "agent-turn-ended";
      trust: "process-record-only";
      provider: "codex";
      status: string;
    };
```

## 5. Canonical packet projection

The adapter should use deterministic projection.

Example:

```text
[NORMPROOF REPAIR PACKET]
packet-id: ...
target-checkpoint: ...
target-revision: ...
instructions:
- ...
required-evidence:
- ...
constraints:
- ...
completion-rule:
...
[END NORMPROOF REPAIR PACKET]
```

Requirements:

- projection bytes are deterministic;
- projection hash is stored;
- canonical packet hash is stored;
- App Server request ID is stored;
- delivery settlement is recorded;
- no projection is treated as proof evidence;
- Agent response is not parsed from arbitrary prose when a structured response can be requested.

## 6. Repair result and completion claim

Codex should be asked to return only the compact protocol object required by NormProof.

A completion message may be human-readable, but the adapter should separately request a strict structured object for:

- `RepairResult`;
- `CompletionClaim`.

The adapter should validate the object through existing NormProof validators. Codex-generated schema compliance is not a substitute for NormProof semantic validation.

## 7. Backpressure and retry

The App Server uses bounded queues and may report overload. Any retry must be limited to transport-level requests that are proven not to have been accepted.

NormProof must preserve delivery semantics:

```text
request definitely rejected before acceptance
→ bounded transport retry may be allowed

acceptance or write outcome unknown
→ delivery outcome remains unknown
→ quarantine; do not blindly resend
```

Application-level repair rounds must never be implemented as transport retry.

## 8. App Server events versus evidence

| Codex event | NormProof classification | Follow-up |
| --- | --- | --- |
| Turn started | Process record | None |
| Shell command item | Agent-reported claim | Independent verifier/checkpoint if relevant |
| File-edit item | Agent-reported claim | Capture actual workspace |
| Turn completed | Process record | May request structured result |
| Final agent message | Low-authority claim | Validate completion claim separately |
| Token usage | Operational metadata | Never proof |
| Approval request | Control boundary | Require explicit policy/user decision |

## 9. Security and permissions

Codex permissions and sandbox settings may reduce agent risk, but they do not replace NormProof policy.

NormProof still owns:

- allowed mutation paths;
- forbidden paths;
- verification allowlist;
- secret-carrier rejection;
- evidence read policy;
- checkpoint freshness;
- final proof ownership.

The App Server also exposes commands and filesystem operations that are broader than NormProof needs. The adapter should implement a minimal allowlist and avoid using unrelated endpoints.

## 10. Testing strategy

Use a deterministic fake App Server before testing the real binary.

Test:

- initialization order;
- schema-version mismatch;
- task delivery;
- repair delivery;
- overload rejection;
- unknown write settlement;
- duplicated notifications;
- out-of-order notification handling;
- turn interruption;
- process exit before result;
- invalid structured result;
- events from another thread;
- reattach and thread resume;
- no adapter path writes proof artifacts.

Then run a pinned Codex integration fixture in a temporary repository.

## 11. Reuse decision

Reuse:

- App Server transport;
- generated schemas;
- lifecycle notifications;
- structured request/response mechanics;
- thread/turn correlation.

Do not reuse:

- Codex's internal task-completion decision as proof;
- Codex file-change reports as workspace evidence;
- Codex command results as automatically admitted evidence;
- Codex thread/turn model as the NormProof proof state machine.

The result should be a better Codex integration, not a Codex-dependent NormProof core.
