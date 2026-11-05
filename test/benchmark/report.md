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

Average full context estimated bytes: 36817.67
Average minimal context estimated bytes: 1236.83
Average omitted estimated bytes: 35580.83
Average context bundle artifact bytes: 9455.5
Average context bundle estimated bytes omitted: 26988.33
Average full-cards bundle bytes: 9829.33
Average blocking-only bundle bytes: 7548.5
Average full-cards bundle estimated bytes omitted: 26988.33
Average blocking-only bundle estimated bytes omitted: 29269.17

| Case | Expected | Actual | Proof gaps | Terminal blocking gaps | Diagnostic gaps | Next action | Requested evidence | Full bytes | Context bundle artifact bytes | Full-cards bytes | Blocking-only bytes | Full-cards omitted | Blocking-only omitted |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| read-only-sufficient-evidence | proven | proven | 7 | 0 | 7 | none |  | 23454 | 2706 | 7550 | 2249 | 15904 | 21205 |
| read-only-missing-proof | not_proven | not_proven | 23 | 23 | 0 | provide-evidence | git_status, git_diff, changed_files, verification_command, verification_exit_code, git_status_before, git_status_after, git_diff_before, git_diff_after | 31818 | 13907 | 12034 | 10918 | 19784 | 20900 |
| controlled-mutation-valid-verification | proven | proven | 2 | 0 | 2 | none |  | 32009 | 2717 | 5881 | 2260 | 26128 | 29749 |
| controlled-mutation-failed-verification | failed | failed | 7 | 5 | 2 | rerun-verification | verification_exit_code, verification_command | 38155 | 6892 | 8047 | 5626 | 30108 | 32529 |
| host-claim-only-final-answer | not_proven | not_proven | 24 | 24 | 0 | provide-evidence | git_status, git_diff, changed_files, verification_command, verification_exit_code, verification_output | 49662 | 16172 | 13479 | 12866 | 36183 | 36796 |
| artifact-generation-missing-evidence | not_proven | not_proven | 19 | 19 | 0 | provide-evidence | git_status, git_diff, verification_command, verification_exit_code, verification_output | 45808 | 14339 | 11985 | 11372 | 33823 | 34436 |
