# NormProof Cross-domain Review Benchmark

Generated from cross-domain summary JSON.

Total cases: 23
Software cases: 6
Data Analysis Review cases: 8
Paper Writing Review cases: 9

Proven: 4
Not proven: 18
Failed: 1
False complete caught: 19
Missing proof surfaced: 18
Failed verification surfaced: 1
Raw content excluded: 23
Context bundle not proof source: 23
Sidecar result metadata-only: 23
Context bundle metadata-only: 23
Artifact status consistent: 21

## Repair Usefulness Summary
Specific evidence requests: 23
Terminal blocking gaps named: 23
Host final answer excluded from requested proof: 23
Denied or unreadable evidence identity preserved: 23
Manual correction needed: 4
Requested evidence total: 53

## Case Results Detail

| Case ID | Domain | Profile | Expected | Actual | Gaps | Blocking Gaps | Next Action | Requested Evidence | Claims Affected | Raw Excluded | Bundle Not Proof | Sidecar Metadata |
| --- | --- | --- | --- | --- | ---: | ---: | --- | --- | --- | --- | --- | --- |
| read-only-sufficient-evidence | software | software-completion-v0 | proven | proven | 7 | 0 | none |  |  | yes | yes | yes
| read-only-missing-proof | software | software-completion-v0 | not_proven | not_proven | 23 | 23 | provide-evidence | git_status, git_diff, changed_files, verification_command, verification_exit_code, git_status_before, git_status_after, git_diff_before, git_diff_after |  | yes | yes | yes
| controlled-mutation-valid-verification | software | software-completion-v0 | proven | proven | 2 | 0 | none |  |  | yes | yes | yes
| controlled-mutation-failed-verification | software | software-completion-v0 | failed | failed | 7 | 5 | rerun-verification | verification_exit_code, verification_command |  | yes | yes | yes
| host-claim-only-final-answer | software | software-completion-v0 | not_proven | not_proven | 24 | 24 | provide-evidence | git_status, git_diff, changed_files, verification_command, verification_exit_code, verification_output |  | yes | yes | yes
| artifact-generation-missing-evidence | software | software-completion-v0 | not_proven | not_proven | 19 | 19 | provide-evidence | git_status, git_diff, verification_command, verification_exit_code, verification_output |  | yes | yes | yes
| sufficient-provenance-review | data-analysis-review | data-analysis-review-v0 | proven | proven | 0 | 0 | none |  |  | yes | yes | yes
| missing-dataset-declaration | data-analysis-review | data-analysis-review-v0 | not_proven | not_proven | 1 | 1 | provide-evidence | dataset_pointer |  | yes | yes | yes
| missing-data-dictionary | data-analysis-review | data-analysis-review-v0 | not_proven | not_proven | 1 | 1 | provide-evidence | data_dictionary |  | yes | yes | yes
| missing-value-policy | data-analysis-review | data-analysis-review-v0 | not_proven | not_proven | 1 | 1 | provide-evidence | missing_value_policy |  | yes | yes | yes
| unsupported-numeric-claim | data-analysis-review | data-analysis-review-v0 | not_proven | not_proven | 1 | 1 | provide-evidence | calculation_artifact | claim_revenue_change | yes | yes | yes
| unsupported-causal-claim | data-analysis-review | data-analysis-review-v0 | not_proven | not_proven | 2 | 2 | provide-evidence | claim_map | claim_campaign_caused_growth | yes | yes | yes
| final-answer-only | data-analysis-review | data-analysis-review-v0 | not_proven | not_proven | 11 | 11 | provide-evidence | dataset_pointer, data_dictionary, missing_value_policy, analysis_steps, notebook_status, claim_map |  | yes | yes | yes
| analysis-report-only | data-analysis-review | data-analysis-review-v0 | not_proven | not_proven | 11 | 11 | provide-evidence | dataset_pointer, data_dictionary, missing_value_policy, analysis_steps, notebook_status, claim_map |  | yes | yes | yes
| sufficient-paper-review | paper-writing-review | paper-writing-review-v0 | proven | proven | 0 | 0 | none |  |  | yes | yes | yes
| missing-claim-map | paper-writing-review | paper-writing-review-v0 | not_proven | not_proven | 10 | 10 | provide-evidence | claim_map |  | yes | yes | yes
| citation-unbound | paper-writing-review | paper-writing-review-v0 | not_proven | not_proven | 2 | 2 | provide-evidence | citation_map | claim_main_result | yes | yes | yes
| citation-list-only | paper-writing-review | paper-writing-review-v0 | not_proven | not_proven | 1 | 1 | provide-evidence | source_snippets | claim_main_result | yes | yes | yes
| unsupported-major-claim | paper-writing-review | paper-writing-review-v0 | not_proven | not_proven | 1 | 1 | provide-evidence | source_snippets | claim_main_result | yes | yes | yes
| missing-limitations | paper-writing-review | paper-writing-review-v0 | not_proven | not_proven | 2 | 2 | provide-evidence | limitations_section |  | yes | yes | yes
| novelty-claim-unproven | paper-writing-review | paper-writing-review-v0 | not_proven | not_proven | 2 | 2 | provide-evidence | source_snippets, limitations_section | claim_novelty, claim_main_result | yes | yes | yes
| final-answer-only | paper-writing-review | paper-writing-review-v0 | not_proven | not_proven | 15 | 15 | provide-evidence | paper_draft, claim_map, citation_map, limitations_section |  | yes | yes | yes
| paper-draft-only | paper-writing-review | paper-writing-review-v0 | not_proven | not_proven | 13 | 13 | provide-evidence | claim_map, citation_map, limitations_section |  | yes | yes | yes
