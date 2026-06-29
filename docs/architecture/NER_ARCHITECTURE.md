# Norm Engineering Runtime Architecture

This document defines the three-layer architecture of the Norm Engineering Runtime and the proof kernel at its center.

## Three-Layer Structure

```
Host Adapter Surface
       ↕
Norm Engineering Runtime
       ↕
  Norm-Proof Kernel
```

### Norm Engineering Runtime

The runtime layer that turns domain work norms into executable, verifiable, auditable, and evolvable runtime constraints. It coordinates Gate Engine, Task IR, Artifact Requirement Compiler, Context Selection, Controlled Executor, Trace and Replay, and Feedback-to-Norm Proposal. It is domain-aware but remains host-neutral.

### Norm-Proof Kernel

The proof layer. The existing detachable completion-proof harness is this kernel. It evaluates whether a host completion claim is proven by explicit evidence. It owns proof semantics: verdict derivation, obligation closure, evidence binding, proof gaps, and the ledger. It does not perform domain tasks. It turns completion into a proof-backed verdict. Host claims are not proof.

### Host Adapter Surface

The boundary layer. Adapters bridge the runtime to host execution environments. Adapters own filesystem access, process execution, run directory layout, host-specific normalization, and evidence reading. Adapters must not decide terminal truth. Adapters must not redefine proof semantics owned by the kernel. The kernel stays host-agnostic.

## Core Concepts

### Gate Engine

Evaluates whether a step, artifact, or transition satisfies the applicable norm before execution can proceed. Gates are rule-driven and evidence-backed. They prevent false completion claims from passing through. Gates protect the kernel from host self-claims.

### Task IR

A structured, machine-readable representation of the task. It decouples user intent from execution mechanics. The Task IR carries what must be done, what norms apply, what evidence is required, and what artifacts are expected. It does not carry raw prompt instructions.

### Artifact Requirement Compiler

Translates norm pack obligations into a concrete set of required artifacts. It declares what must exist, what shape it must have, and what authority level it requires. It feeds the Gate Engine and the proof kernel with obligation specifications.

### Context Selection

Determines what information the runtime exposes to the host at each step. It enforces progressive disclosure: the host sees only what it needs to produce the next required artifact. It prevents the host from injecting its own summaries, reports, or narratives as evidence.

### Controlled Executor

Runs host-side tool invocations under runtime oversight. It enforces scope boundaries, captures execution metadata, and prevents unauthorized side effects. It does not execute domain tasks directly. It ensures the host's execution is observable and auditable.

### Trace and Replay

Records structured, compact execution metadata for every step. Trace entries are small, typed, and free of raw evidence bodies, host final answers, command output, or report text. Replay uses trace entries to reconstruct the execution path for audit, debugging, and regression protection.

### Feedback-to-Norm Proposal

Converts human review feedback, proof gap patterns, and execution anomalies into structured proposals for norm pack improvements. It closes the loop between runtime observations and norm evolution. Proposals are compact, evidence-referenced, and never include raw task content.
