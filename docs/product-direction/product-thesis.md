# Product Thesis

## What NormProof is

NormProof supplies the architectural norms a user cannot specify, and enforces them at checkpoints
inside the agent's working session.

The original claim stands and is now measured:

> Host claimed complete is not the same as proven complete.

What this document adds is *which* gap matters most, and it is not the one the project has been
building against. The expensive gap is not the agent lying about completion. It is the agent
completing the task correctly while degrading the structure of the system, in a way no existing
tool detects.

## The measured basis

### Architecture decays with volume, and code-level tools are blind to it

A controlled study of agent-driven development (90 CodeContest problems across five models, plus 20
generated repositories from a multi-agent framework across five application scenarios at four
prompt-detail levels) measured smell density against size at three levels:

| Size metric | Code smells | Structural smells | **Architectural smells** |
| --- | --- | --- | --- |
| Total files | 0.33 (p=0.153) | 0.06 (p=0.804) | **0.72 (p<0.001)** |
| Total lines | 0.53 (p=0.017) | 0.59 (p=0.007) | **0.94 (p<0.001)** |

The authors name this the **Volume-Quality Inverse Law**. File-count growth degrades architecture
while tripping no local detector at all.

They also name the qualitative form: the **modular mirage** — files get split, semantic cohesion does
not follow, evidenced by Scattered Functionality and Unstable Dependencies co-occurring. Dominant
defects were centralization of logic into manager classes instead of delegation, and invocation
logic rewritten inline rather than wrapped — a copy-paste style that inflates volume.

**Functional correctness was decoupled from structural quality.** The work passes. The structure
rots.

### Capability does not fix it, and neither do longer prompts

From the same study:

- **Prompt detail had no effect on any smell level (p>0.8).** Four progressively more detailed
  prompt stages produced no statistically significant architectural improvement.
- **Few-shot prompting made the largest models worse.** Long Methods went 11 → 13 for the largest
  coder model, 5 → 8 for the strongest general model.
- Smaller models logged zero Long Methods, which the authors attribute to failing before writing
  enough code to trip a threshold rather than to better design.
- They characterize current agents as competent junior developers lacking architectural foresight.

This is the direct refutation of the prompt-scaffolding approach, measured. It is also why
`innovation.md`'s two objections to prompt-based norms — context pressure and attention
unreliability — are not merely practical concerns to be engineered around. **More prompt does not
produce better architecture.**

### The decay is visible at population scale

Four years of code-change data across 211 million lines (2021–2025):

| Signal | Direction |
| --- | --- |
| Code block duplication | **up 81%** |
| Within-commit copy/paste | up 41% |
| Error-masking constructs | up 47% |
| Two-week churn | up 15% |
| Cross-file function calls (reuse proxy) | **down 35%** |
| Refactoring line moves | **down 70%** |
| Long-term legacy maintenance | down 74% |

Moved/refactored code fell from 25% of changes to under 10%; copy-pasted code rose from 8% to 18%.
The publisher labels the pattern **write-only mode**.

*Provenance caveat, stated because it matters:* this data comes from a vendor selling tooling that
attributes lines to assistants and scores rework. It measures correlation over time, not causation.
It is directionally corroborated by the controlled study above, which does not share that interest.

### What static analysis at scale does and does not catch

A large mining study (302,579 AI-attributed commits across 6,299 repositories, Jan 2024–Oct 2025)
found 484,366 introduced issues, of which **89.3% were code smells**, 6.0% correctness, 4.7%
security. Net effect on code smells was roughly neutral — 439,817 fixed against 432,748 introduced.
**22.7% of tracked issues survive at HEAD**, with cumulative surviving debt exceeding 100k issues by
early 2026.

The decisive line for this project is the authors' own scope statement: *"Architectural debt, design
erosion, documentation debt, and test adequacy issues are outside the scope of our tools."*

Industry-standard static analysis, run at population scale, **does not measure the thing that
degrades**. Separate research confirms architectural smells correlate with code smells in only a very
low number of occurrences — they are distinct signals, and architectural problems cannot be derived
from code-smell detection.

**That gap is the product's territory.**

### The claim, stated at the strength the evidence supports

`innovation.md` frames the target as 隐形 bug — defects that surface later. **This project does not
make that claim**, because the literature does not support it. What the literature establishes is
that smelly and design-smelly classes show measurably higher **fault-proneness and change-proneness**,
with the effect strengthening when smells co-occur. It does not establish defect *latency* — that
defects lie dormant before discovery.

The claim this project makes is therefore:

> **This structure will cost more to change and will break more often.**

Not "this hides a bug." The first is measured; the second is not. Every user-facing message,
obligation description, and repair instruction must hold to this line. An obligation may say *this
import inverts the layer direction and will make this module expensive to change*; it may not say
*this will cause a bug later*.

## Who it is for

`problem.md` states the target directly: *a person without the technical background to specify a
clean architecture, using an agent product to build a project.*

The measurements above say this user has a specific, unfixable-by-prompting problem: the norm has to
come from somewhere other than their prompt, and it has to be enforced by something other than the
model's attention.

**Two user tiers, one mechanism.**

| Tier | Supplies the norm | Uses |
| --- | --- | --- |
| Non-expert | NormProof's packaged norms | zero configuration |
| Expert / organisation | Own norm pack | encodes house rules |

The author is the first expert-tier user, and this repository is the first norm pack. That is the
daily-use loop, and it is how the norms get validated before a non-expert ever depends on them. It
is a means, not the goal.

## What NormProof is not

- Not a document generator. The spec-driven ecosystem covers that ground.
- Not a review tool that reports after work is finished.
- Not an agent, and not a supervisor of an agent's keystrokes.
- Not a replacement for tests, linting, or continuous integration — it operates on the layer those
  do not reach.
- Not a judge implemented by model text.

## Invariants this thesis does not touch

The authority model in `AGENTS.md` is preserved without exception:

- the Agent executes work but cannot prove completion;
- adapters collect and coordinate but never decide proof truth;
- only the Proof Kernel determines obligation closure, verdicts, ledger acceptance, and final proof;
- evidence authority levels A0–A4 hold, and A3/A4 may not close a blocking obligation;
- `RunInputs` stays frozen;
- missing, unreadable, denied, oversized, invalid, or stale evidence stays attributable and becomes a
  proof gap.

Moving enforcement from an operator-driven terminal session to an in-session programmatic gate does
not move authority. It removes the human claim from the path entirely, which is a stricter boundary,
not a looser one.
