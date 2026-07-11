# Agent Adapter Protocols

## Purpose

NormProof is host-neutral. It should support multiple coding agents without embedding their internal semantics into the runtime or proof kernel.

```text
AgentAdapter
├── PipeAgentAdapter
├── CodexAppServerAdapter
└── AcpAgentAdapter
```

Each adapter converts an external protocol into NormProof-owned lifecycle observations and claim candidates.

## Common Agent Adapter Contract

A common adapter should expose capabilities such as:

- initialize or attach;
- start or resume a session;
- deliver task packet projection;
- deliver repair packet projection;
- receive structured result candidates;
- observe lifecycle events;
- interrupt current work;
- settle child or session;
- report transport capabilities;
- close safely.

The adapter contract should not expose proof operations.

## Pipe Adapter

The line-oriented pipe adapter remains the minimum common denominator.

Strengths:

- simple process model;
- portable across many command-line agents;
- easy to exercise with deterministic child fixtures;
- no dependency on an agent-specific SDK.

Limitations:

- terminal formatting may be difficult to interpret;
- no standard structured result channel;
- no full PTY semantics;
- detached descendants may escape direct-child ownership;
- delivery acknowledgement is unavailable.

The pipe adapter is useful as a universal fallback, not the model for all rich integrations.

## Codex App Server

Codex App Server provides a bidirectional JSON-RPC-style protocol over newline-delimited JSON on stdio and can generate TypeScript or JSON Schema artifacts matching the installed Codex version.

Reusable capabilities include:

- initialization handshake;
- thread start, resume, and fork;
- turn start and interrupt;
- streamed turn and item notifications;
- structured shell-command and file-edit items;
- turn completion status;
- generated version-matched schemas;
- bounded transport queues and explicit overload errors.

### NormProof Mapping

| Codex concept | NormProof use |
| --- | --- |
| Thread | Agent session correlation |
| Turn | One task or repair interaction |
| Item | Process observation or claim candidate |
| `turn/completed` | Lifecycle completion signal, not proof |
| Command or file-edit item | Agent-reported activity metadata |
| Generated schema | Compatibility fixture input |
| Thread resume | Adapter restoration aid |

Codex events remain agent-side records. NormProof must independently capture workspace state and verification results.

### Integration Boundary

The Codex adapter should:

- select a supported message subset;
- pin or generate schema fixtures;
- preserve upstream thread, turn, and item IDs;
- normalize overload, interruption, and transport failures;
- avoid experimental messages without an explicit capability flag;
- never use Codex final messages as proof evidence.

## Agent Client Protocol

Agent Client Protocol standardizes communication between code editors or clients and coding agents. It provides negotiated protocol versions, capability discovery, versioned JSON Schema, and an official TypeScript SDK.

ACP is valuable as a broader interoperability adapter.

Reusable concepts include:

- initialization and protocol negotiation;
- capabilities;
- typed request, response, and notification messages;
- generated schema artifacts;
- official language SDKs;
- separation between wire protocol version and schema artifact version.

ACP can standardize session initialization, task delivery, progress notifications, result transport, cancellation, and capability discovery. It does not standardize NormProof obligations, evidence authority, checkpoint freshness, or terminal proof.

## Capability Negotiation

An adapter capability record may include:

```json
{
  "structuredResult": true,
  "streamedLifecycle": true,
  "resume": true,
  "interrupt": true,
  "fileEditEvents": true,
  "commandEvents": true,
  "fullPty": false,
  "deliveryAcknowledgement": false
}
```

The runtime should adapt behavior based on capabilities rather than agent brand.

## Normalized Lifecycle Events

A useful event model includes:

- session initialized;
- interaction started;
- activity observed;
- result candidate received;
- interaction completed;
- interaction interrupted;
- transport overloaded;
- transport failed;
- session settlement confirmed;
- session settlement unconfirmed.

Every event should carry external correlation IDs and a bounded metadata projection.

## Schema and Compatibility Strategy

For Codex, generate schema from the installed supported version, commit selected fixtures, test assumptions, and reject unsupported semantic changes.

For ACP, negotiate the wire version, record the schema artifact version separately, use official SDK types behind the adapter, and retain capability negotiation results.

## Learning Outcome

Agent protocols improve structure and lifecycle control. They do not remove the need for independent checkpoints, verification, reconciliation, evidence admission, and proof evaluation.
