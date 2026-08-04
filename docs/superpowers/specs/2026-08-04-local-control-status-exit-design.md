# Local Control Status and Controlled Exit Design

## Scope

This repair closes two existing boundary defects in the owner-local Supervisor
workflow. It keeps the canonical Supervisor status projection, local-control
protocol, terminal session owner, stable attach entry, and installed acceptance
harness as the semantic owners.

## Status response

`renderStatus` remains the one canonical status projection. The local-control
Supervisor projection becomes operation-aware: a `status` operation keeps the
complete rendered message, while short diagnostic operations retain the current
bounded text behavior. The existing 32 KiB encoded response frame remains the
only response capacity boundary; the 4 KiB command-text bound is not reused for
structured status output.

The server encodes the complete response before delivery. If the complete
response cannot fit, it sends a short `response_delivery_failed` response with
the original operation and known mutation outcome. A read-only status failure
therefore remains `not_started`. No partially encoded or silently truncated
completed response is emitted. Unicode is handled by the existing UTF-8 frame
validation.

## Controlled exit

The shutdown owner records the first shutdown reason and the termination signal
it sends. Only a `request("exit")` followed by the Supervisor's own SIGTERM is
normalized to a Supervisor-owned clean settlement. A child signal observed
before the Supervisor sends its signal, SIGKILL escalation, signal-driven
attach shutdown, cleanup failure, and unconfirmed termination retain their
existing failure or uncertainty semantics.

The session model remains unchanged: a successful controlled exit settles as a
clean exited session with no child signal propagated, while the endpoint and
managed process resources are cleaned by the existing lifecycle owner.

## Verification

Focused protocol and Supervisor tests cover complete status, near-bound and
over-bound responses, Unicode, and explicit failure projection. Shutdown tests
cover controlled SIGTERM normalization and genuine child signals. The existing
installed PTY acceptance is extended with a real handoff-grown status request,
independent control, endpoint cleanup, exact attach exit status, and a shell
sentinel after attach returns.

Documentation changes remain limited to the internal Supervisor runbook and
installed workflow instructions. No proof, admission, publication, transport,
or lifecycle authority is added.
