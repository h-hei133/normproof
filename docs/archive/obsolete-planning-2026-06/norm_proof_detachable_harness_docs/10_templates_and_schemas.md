<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 10. 模板与 Schema

## 1. Harness Manifest

```json
{
  "name": "normproof-harness",
  "version": "0.1.0",
  "modes": ["shadow", "advisory", "warning", "blocking"],
  "hostAdapters": ["local-cli", "pi-sidecar", "pi-extension", "openai-agents"],
  "capabilities": {
    "compileObligations": true,
    "bindEvidence": true,
    "reviewWrites": true,
    "verifyArtifacts": true,
    "finalizeVerdict": true,
    "exportTrace": true
  },
  "normPacks": [
    "core@0.1.0",
    "software-development@0.1.0",
    "data-analysis@0.1.0",
    "paper-writing@0.1.0"
  ]
}
```

## 2. Task IR

```yaml
task:
  id: task_001
  title: "Add comments feature"
  domain: software-development
  task_type: feature
  goal: "Users can add comments to tasks."
  scope:
    includes:
      - backend_api
      - persistence
      - tests
    excludes:
      - realtime_updates
      - rich_text_editor
  risk_level: medium
  host:
    kind: pi
    session_ref: pi_session_abc
  norm_mode: advisory
  norm_packs:
    - software-development@0.1.0
```

## 3. Norm Pack

```yaml
id: software-development
version: 0.1.0
summary: "Software delivery obligations for trustworthy completion."

obligation_templates:
  - id: task_goal_proven
    type: goal
    severity: blocking
    trigger: always
    required_evidence:
      - behavior_verification
    closure_predicate: goal_behavior_verified == true

  - id: api_contract_updated
    type: contract
    severity: blocking
    trigger: public_api_changed == true
    required_evidence:
      - openapi_diff
      - contract_test_result
    closure_predicate: openapi_updated && contract_tests_passed

  - id: regression_test_added
    type: verification
    severity: blocking
    trigger: task_type == "bugfix"
    required_evidence:
      - regression_test_diff
      - test_result
    closure_predicate: regression_test_present && tests_passed
```

## 4. Obligation Ledger

```yaml
ledger:
  task_id: task_001
  norm_packs:
    - software-development@0.1.0
  obligations:
    - id: task_goal_proven
      severity: blocking
      status: satisfied
      evidence_refs:
        - ev_integration_test_001

    - id: api_contract_updated
      severity: blocking
      status: not_proven
      gap:
        type: missing_evidence
        missing:
          - openapi_diff
          - contract_test_result
      repair_owner: runtime
      repair_attempts: 0
```

## 5. Evidence Ledger

```yaml
evidence:
  - id: ev_pytest_001
    authority: A0
    kind: test_result
    produced_by: verifier
    task_relevance: direct
    source_ref: .normproof/evidence/ev_pytest_001.json
    source_hash: sha256:abc123
    summary: "pytest: 42 passed, 0 failed"
    closes:
      - post_apply_verification_passed
    cannot_close:
      - api_contract_updated
```

## 6. Result Verdict

```yaml
result:
  task_id: task_001
  terminal_verdict: not_proven
  reason: "Blocking obligations remain unclosed."

  task_goal_verdict:
    status: proven
    evidence_refs:
      - ev_integration_test_001

  norm_verdict:
    status: not_proven
    blocking_failures:
      - api_contract_updated
    warnings:
      - future_extension_considered

  artifact_accounting:
    changed:
      - src/routes/comments.ts
      - src/models/comment.ts
    verified:
      - src/routes/comments.ts
    unverified:
      - openapi.yaml

  next_actions:
    - "Update OpenAPI contract."
    - "Run contract tests."
```

## 7. Context Bundle

```yaml
context_bundle:
  version: 0.1.0
  stable_prefix_hash: sha256:...
  phase: repair
  max_tokens: 12000

  task_summary: "Add comments feature. Public API likely changed."

  open_obligations:
    - id: api_contract_updated
      severity: blocking
      required_evidence_summary:
        - openapi_diff
        - contract_test_result

  evidence_summaries:
    - id: ev_diff_001
      authority: A1
      summary: "src/routes/comments.ts adds POST /comments."

  omitted_context:
    - item: full_test_log
      reason: "available by evidence_ref; not needed for current repair"
```

## 8. Repair Plan

```yaml
repair_plan:
  failed_obligation: api_contract_updated
  gap_type: missing_evidence
  next_action:
    kind: edit
    target: openapi.yaml
  intended_to_close:
    - api_contract_updated
  required_post_evidence:
    - openapi_diff
    - contract_test_result
  forbidden_actions:
    - "Mark api_contract_updated as satisfied without verifier evidence."
```

## 9. Host Adapter Config

```yaml
host_adapter:
  id: pi-sidecar
  version: 0.1.0
  mode: shadow
  inputs:
    session_export: .pi/sessions/current.json
    workspace: .
    diff_command: git diff
    test_command: npm test
  events:
    normalize_session: true
    collect_diff: true
    collect_artifacts: true
    intercept_final_claim: false
```

## 10. Token Budget

```yaml
token_budget:
  max_total_input_tokens: 180000
  max_total_output_tokens: 30000
  max_strong_model_calls: 8

  phase_limits:
    classify: 2000
    compile_obligations: 4000
    action_guidance: 8000
    repair: 10000
    finalize: 5000

  router_limits:
    max_open_obligations: 8
    max_evidence_cards: 12
    max_trace_events: 20
    max_norm_tokens: 1500
```

## 11. Software Norm Pack v0

```yaml
id: software-development
version: 0.1.0

blocking_obligations:
  - task_goal_proven
  - changed_files_accounted
  - post_apply_verification_passed
  - result_redaction_passed
  - continuation_state_safe_if_incomplete

conditional_obligations:
  - id: regression_test_added
    when: task_type == "bugfix"
  - id: api_contract_updated
    when: public_api_changed == true
  - id: migration_plan_present
    when: database_schema_changed == true
  - id: architecture_boundary_checked
    when: cross_module_change == true
  - id: artifact_claims_verified
    when: produced_user_facing_artifact == true
```

## 12. Data Analysis Norm Pack v0

```yaml
id: data-analysis
version: 0.1.0

blocking_obligations:
  - input_data_declared
  - missing_value_policy_declared
  - analysis_steps_reproducible
  - claims_trace_to_data

warning_obligations:
  - data_dictionary_present
  - outlier_policy_declared
  - chart_axes_and_units_declared

conditional_obligations:
  - id: causal_claim_requires_method
    when: claim_type == "causal"
  - id: predictive_claim_requires_validation
    when: claim_type == "predictive"
```

## 13. Paper Writing Norm Pack v0

```yaml
id: paper-writing
version: 0.1.0

blocking_obligations:
  - major_claims_extracted
  - claim_evidence_map_present
  - unsupported_claims_marked_not_proven
  - limitations_present

warning_obligations:
  - novelty_claim_checked
  - citation_specificity_checked
  - method_boundary_declared

conditional_obligations:
  - id: empirical_claim_requires_result
    when: claim_type == "empirical"
  - id: comparative_claim_requires_baseline
    when: claim_type == "comparative"
  - id: causal_claim_requires_method
    when: claim_type == "causal"
```
