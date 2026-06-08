# NormProof
NormProof is a detachable completion-proof harness for agentic development workflows.
It does not execute the task itself. Instead, it evaluates whether a host agent's completion claim is supported by explicit evidence.
## v0.1 milestone
The first shadow run verifies a pi host task:
- host final answer exists
- no file mutation occurred when the task requested no modification
- package.json scripts were captured as deterministic evidence
- final answer covered every package.json script key
If all blocking obligations are satisfied, NormProof emits:
```json
{
  "status": "proven"
}
```
Core idea
Host agents may claim completion, but blocking obligations cannot be closed by host claims alone.
They must be backed by evidence such as deterministic checks, git state, test output, or validated artifacts.
