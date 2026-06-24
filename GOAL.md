Project Milestone: v0.22.1 - Sidecar CLI Evidence Path Regression Tests

1. Purpose

v0.22.1 must close the small test coverage gap left by v0.22.

This is a narrow regression-test and documentation milestone.

Do not add new product scope.

Do not add a new domain.

Do not change proof semantics.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- public sidecar CLI evidence path containment is explicitly tested
- public sidecar CLI unreadable evidence behavior is explicitly tested
- public sidecar CLI denied evidence behavior is explicitly tested
- denied or unreadable evidence does not become an empty string
- denied or unreadable evidence does not become proof
- denied or unreadable evidence produces not_proven or a preserved proof gap
- sidecar-result.json remains metadata-only
- context-bundle.json remains a sidecar artifact only
- not_proven remains exit 0 when the command ran successfully
- invalid command input remains exit 1
- blocking enforcement remains exit 2 only when enforcement explicitly blocks
- README documents the tested evidence path behavior clearly
- all required checks pass

3. Evidence Path Containment Tests

Add tests for the public sidecar CLI proving:

- evidence pointer path outside the input file directory is denied
- absolute evidence pointer path outside the input file directory is denied
- path traversal using parent directory segments is denied
- denied evidence does not close any blocking obligation
- denied evidence is represented as an evidence read failure or proof gap
- denied evidence content is not copied into sidecar-result.json
- denied evidence content is not copied into context-bundle.json

Do not weaken the existing containment implementation.

4. Unreadable Evidence Tests

Add tests proving:

- missing evidence file is not treated as empty string
- unreadable evidence result does not close an obligation
- unreadable evidence leads to not_proven or failed according to existing proof rules
- sidecar-result.json records metadata only
- context-bundle.json records compact metadata only

Do not special-case missing evidence into success.

5. CLI Result Envelope Tests

Add or strengthen tests proving sidecar-result.json never includes:

- raw evidence content
- command output
- diff content
- report body
- host final answer body
- context-bundle body

Keep sidecar-result.json as a command result envelope, not a proof source.

6. Documentation

Update README only if needed.

Document clearly:

- evidence paths resolve relative to the sidecar input file directory
- paths outside that directory are denied
- unreadable evidence remains a proof gap or evidence read failure
- denied evidence is never proof
- process success is not proof success

7. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not build an agent loop.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

Do not add files or content containing the user specified banned terms.

8. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

9. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.22.1 sidecar CLI evidence path regression tests.
