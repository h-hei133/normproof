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
Average context bundle artifact bytes: 9291.5
Average context bundle estimated bytes omitted: 25981
Average full-cards bundle bytes: 9687.33
Average blocking-only bundle bytes: 7406.5
Average full-cards bundle estimated bytes omitted: 25981
Average blocking-only bundle estimated bytes omitted: 28261.83

| Case | Expected | Actual | Proof gaps | Terminal blocking gaps | Diagnostic gaps | Next action | Requested evidence | Full bytes | Context bundle artifact bytes | Full-cards bytes | Blocking-only bytes | Full-cards omitted | Blocking-only omitted |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| read-only-sufficient-evidence | proven | proven | 7 | 0 | 7 | none |  | 23089 | 2542 | 7408 | 2107 | 15681 | 20982 |
| read-only-missing-proof | not_proven | not_proven | 23 | 23 | 0 | provide-evidence | git_status, git_diff, changed_files, verification_command, verification_exit_code, git_status_before, git_status_after, git_diff_before, git_diff_after | 31455 | 13743 | 11892 | 10776 | 19563 | 20679 |
| controlled-mutation-valid-verification | proven | proven | 2 | 0 | 2 | none |  | 30452 | 2553 | 5739 | 2118 | 24713 | 28334 |
| controlled-mutation-failed-verification | failed | failed | 7 | 5 | 2 | rerun-verification | verification_exit_code, verification_command | 36598 | 6728 | 7905 | 5484 | 28693 | 31114 |
| host-claim-only-final-answer | not_proven | not_proven | 24 | 24 | 0 | provide-evidence | git_status, git_diff, changed_files, verification_command, verification_exit_code, verification_output | 48108 | 16008 | 13337 | 12724 | 34771 | 35384 |
| artifact-generation-missing-evidence | not_proven | not_proven | 19 | 19 | 0 | provide-evidence | git_status, git_diff, verification_command, verification_exit_code, verification_output | 44308 | 14175 | 11843 | 11230 | 32465 | 33078 |
