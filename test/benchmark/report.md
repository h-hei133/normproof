# NormProof Software Benchmark

Generated from summary JSON.

Total cases: 6
Proven: 2
Not proven: 3
Failed: 1
False complete caught: 4
Missing proof surfaced: 3
Failed verification surfaced: 1

Repair usefulness
Specific evidence requests: 6
Terminal blocking gaps named: 6
Host final answer excluded from requested proof: 6
Denied or unreadable evidence identity preserved: 6
Manual correction needed: 4
Requested evidence total: 22

Average full context estimated bytes: 35668.33
Average minimal context estimated bytes: 1245.33
Average omitted estimated bytes: 34423
Average context bundle artifact bytes: 9455.5
Average context bundle estimated bytes omitted: 25839
Average full-cards bundle bytes: 9829.33
Average blocking-only bundle bytes: 7548.5
Average full-cards bundle estimated bytes omitted: 25839
Average blocking-only bundle estimated bytes omitted: 28119.83

| Case | Expected | Actual | Proof gaps | Terminal blocking gaps | Diagnostic gaps | Next action | Requested evidence | Full bytes | Context bundle artifact bytes | Full-cards bytes | Blocking-only bytes | Full-cards omitted | Blocking-only omitted |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| read-only-sufficient-evidence | proven | proven | 7 | 0 | 7 | none |  | 23089 | 2706 | 7550 | 2249 | 15539 | 20840 |
| read-only-missing-proof | not_proven | not_proven | 23 | 23 | 0 | provide-evidence | git_status, git_diff, changed_files, verification_command, verification_exit_code, git_status_before, git_status_after, git_diff_before, git_diff_after | 31455 | 13907 | 12034 | 10918 | 19421 | 20537 |
| controlled-mutation-valid-verification | proven | proven | 2 | 0 | 2 | none |  | 30452 | 2717 | 5881 | 2260 | 24571 | 28192 |
| controlled-mutation-failed-verification | failed | failed | 7 | 5 | 2 | rerun-verification | verification_exit_code, verification_command | 36598 | 6892 | 8047 | 5626 | 28551 | 30972 |
| host-claim-only-final-answer | not_proven | not_proven | 24 | 24 | 0 | provide-evidence | git_status, git_diff, changed_files, verification_command, verification_exit_code, verification_output | 48108 | 16172 | 13479 | 12866 | 34629 | 35242 |
| artifact-generation-missing-evidence | not_proven | not_proven | 19 | 19 | 0 | provide-evidence | git_status, git_diff, verification_command, verification_exit_code, verification_output | 44308 | 14339 | 11985 | 11372 | 32323 | 32936 |
