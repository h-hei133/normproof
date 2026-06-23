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
Average context bundle bytes: 9340.33
Average context bundle estimated bytes omitted: 25531

| Case | Expected | Actual | Proof gaps | Terminal blocking gaps | Diagnostic gaps | Full bytes | Bundle bytes | Bundle omitted bytes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| read-only-sufficient-evidence | proven | proven | 7 | 0 | 7 | 23115 | 7474 | 15641 |
| read-only-missing-proof | not_proven | not_proven | 13 | 13 | 0 | 27433 | 9685 | 17748 |
| controlled-mutation-valid-verification | proven | proven | 2 | 0 | 2 | 30459 | 5805 | 24654 |
| controlled-mutation-failed-verification | failed | failed | 7 | 5 | 2 | 36509 | 7883 | 28626 |
| host-claim-only-final-answer | not_proven | not_proven | 24 | 24 | 0 | 48005 | 13438 | 34567 |
| artifact-generation-missing-evidence | not_proven | not_proven | 19 | 19 | 0 | 43707 | 11757 | 31950 |
