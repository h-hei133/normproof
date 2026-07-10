# NormProof v2 Product Definition

## One-sentence definition

NormProof v2 is a terminal-first proof sidecar and agent supervisor for norm-governed development work.

## Product shape

NormProof v2 has four layers:

1. Proof Kernel
2. Machine JSON Protocol
3. Terminal Agent Supervisor
4. Optional Integrations

The first three layers are the v2 product. Optional integrations can come later and must not define the core product.

## Proof Kernel

The proof kernel evaluates obligations, evidence pointers, proof gaps, verdicts, and ledgers.

It does not execute agent work. It does not decide terminal UI behavior. It does not accept an agent claim as proof.

`verdict.json` and `ledger.json` remain the proof truth surfaces.

## Machine JSON Protocol

The machine protocol is the stable interface between NormProof and the agent session. It defines task packets, checkpoints, observations, gate results, repair packets, completion claims, and final proof summaries.

The agent-facing payload should be JSON-first. A second language model is not required to rewrite NormProof output before the agent can use it.

## Terminal Agent Supervisor

The terminal supervisor is the main v2 user surface.

## Implemented v2.5.1 boundary

The implemented supervisor flow is attach, checkpoint, allowlisted verification capture, gate result, and repair packet storage. These are process records only. A repair packet is not sent to the agent and is not executed. The v2.5.1 supervisor does not write `verdict.json` or `ledger.json`.

Repair delivery, repair-result admission, and final proof remain planned capabilities. They must not be described as current supervisor behavior.

Expected command shape:

```bash
np attach <agent-cli>
```

The supervisor should:

- launch the terminal agent;
- preserve normal agent interaction;
- intercept NormProof control commands;
- create checkpoints;
- collect bounded workspace evidence;
- run allowed verification commands;
- build gate results;
- produce repair packets.

## Optional Integrations

Optional integrations include an MCP server, GitHub automation, editor extensions, desktop companions, and service APIs.

These are not the v2 starting point. They should reuse the protocol after the terminal supervisor is proven.

## Product boundary

NormProof v2 is not:

- an autonomous coding agent;
- a general shell runner;
- a replacement for CI;
- a UI wrapper only;
- a plugin-only product;
- a proof decision made by model text.

NormProof v2 is:

- a proof sidecar;
- an agent supervisor;
- a checkpoint gate;
- an evidence accountant;
- a repair loop driver.
