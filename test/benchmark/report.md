# NormProof Software Benchmark

Generated from summary JSON.

Total cases: 6
Proven: 2
Not proven: 3
Failed: 1
False complete caught: 4
Missing proof surfaced: 3
Failed verification surfaced: 1

Average full context estimated bytes: 34871.33
Average minimal context estimated bytes: 1138.5
Average omitted estimated bytes: 33732.83

| Case | Expected | Actual | Proof gaps | Full bytes | Minimal bytes | Omitted bytes |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| read-only-sufficient-evidence | proven | proven | 7 | 23115 | 511 | 22604 |
| read-only-missing-proof | not_proven | not_proven | 13 | 27433 | 1023 | 26410 |
| controlled-mutation-valid-verification | proven | proven | 2 | 30459 | 173 | 30286 |
| controlled-mutation-failed-verification | failed | failed | 7 | 36509 | 878 | 35631 |
| host-claim-only-final-answer | not_proven | not_proven | 24 | 48005 | 2164 | 45841 |
| artifact-generation-missing-evidence | not_proven | not_proven | 19 | 43707 | 2082 | 41625 |
