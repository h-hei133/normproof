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
Average context bundle artifact bytes: 8733.83
Average context bundle estimated bytes omitted: 25627.67
Average full-cards bundle bytes: 9243.67
Average blocking-only bundle bytes: 6962.83
Average full-cards bundle estimated bytes omitted: 25627.67
Average blocking-only bundle estimated bytes omitted: 27908.5

| Case | Expected | Actual | Proof gaps | Terminal blocking gaps | Diagnostic gaps | Full bytes | Context bundle artifact bytes | Full-cards bytes | Blocking-only bytes | Full-cards omitted | Blocking-only omitted |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| read-only-sufficient-evidence | proven | proven | 7 | 0 | 7 | 23115 | 2542 | 7408 | 2107 | 15707 | 21008 |
| read-only-missing-proof | not_proven | not_proven | 13 | 13 | 0 | 27433 | 10762 | 9507 | 8391 | 17926 | 19042 |
| controlled-mutation-valid-verification | proven | proven | 2 | 0 | 2 | 30459 | 2553 | 5739 | 2118 | 24720 | 28341 |
| controlled-mutation-failed-verification | failed | failed | 7 | 5 | 2 | 36509 | 6624 | 7817 | 5396 | 28692 | 31113 |
| host-claim-only-final-answer | not_proven | not_proven | 24 | 24 | 0 | 48005 | 15947 | 13300 | 12687 | 34705 | 35318 |
| artifact-generation-missing-evidence | not_proven | not_proven | 19 | 19 | 0 | 43707 | 13975 | 11691 | 11078 | 32016 | 32629 |
