# 10. 阶段验收清单

## 1. 总体 Definition of Done

任何阶段只有满足以下条件，才算完成：

```text
1. 有可运行命令
2. 有 JSON 产物
3. 有 e2e fixture
4. 有 not-proven / failed negative case
5. 不破坏旧版本兼容
6. report 只是 ledger/verdict 的可读投影
7. 没有让 LLM / host / artifact existence 越权下 terminal verdict
```

## 2. v0.7 Checklist：Norm Engine + Software Completion Norm v0

必须完成：

```text
[ ] norm-packs/software-completion-v0/profile.json
[ ] norm profile schema
[ ] norm profile loader
[ ] norm engine compiler
[ ] compiled obligations include source/profile/version
[ ] task.json 支持 normProfile 或默认 profile
[ ] check-run 使用 compiled obligations
[ ] ledger.json 展示 norm profile metadata
[ ] report.md 展示 Norm Profile 和 Obligation Summary
[ ] v0.1-v0.6 fixtures 继续通过
[ ] v0.7 happy path fixture
[ ] v0.7 missing evidence fixture
```

禁止完成方式：

```text
[ ] 只写 README 不接入 check-run
[ ] 只把规范写进 prompt
[ ] 只改 report 不改 ledger
[ ] 只生成 profile 但 Truth Kernel 仍完全硬编码
```

## 3. v0.8 Checklist：Evidence Binding + Verdict Aggregation

必须完成：

```text
[ ] evidence registry / evidence index
[ ] evidence authority 字段
[ ] obligation evidenceBindings
[ ] proof gap taxonomy
[ ] verdict aggregator 独立模块
[ ] verdict.json 包含 terminalVerdict + normVerdict + verificationVerdict
[ ] ledger.json 可以回答每条 obligation 被哪些 evidence 支撑
[ ] report.md 包含 Verdict Derivation
[ ] missing_evidence fixture
[ ] failed_verification fixture
[ ] untrusted_evidence fixture
```

禁止完成方式：

```text
[ ] final answer 声称测试通过就关闭 verification
[ ] evidence 文件存在就默认通过
[ ] report 文本参与 verdict
```

## 4. v0.9 Checklist：Obligation-driven Repair Plan

必须完成：

```text
[ ] repair-plan.json schema
[ ] proof gap -> repair owner mapping
[ ] nextEvidenceNeeded 字段
[ ] recommendedActions 字段
[ ] forbiddenShortcuts 字段
[ ] report.md Repair Plan section
[ ] missing verification -> verifier repair fixture
[ ] failed verification -> host repair fixture
[ ] human review required fixture
```

禁止完成方式：

```text
[ ] 自动 apply repair patch
[ ] host final answer 直接证明 repair 成功
[ ] repair plan 只是自然语言建议，没有 obligationId
```

## 5. v0.10 Checklist：Norm Modes + Token / Scope Control

必须完成：

```text
[ ] task.json 支持 normMode
[ ] shadow mode 不阻断旧 complete，但记录 wouldBlock
[ ] advisory mode 进入 report，但不阻断 complete
[ ] blocking mode 缺 blocking obligation 时 terminalVerdict != complete
[ ] open-obligations-summary.json
[ ] report.md 解释 normMode 对 verdict 的影响
[ ] 同一 fixture 在 shadow/advisory/blocking 下行为可验证
```

禁止完成方式：

```text
[ ] 所有规范默认 blocking
[ ] 把完整 norm profile 塞进 host prompt
[ ] 用 token-heavy LLM judge 替代 deterministic checks
```

## 6. v0.11 Checklist：Detachable Harness Contract

必须完成：

```text
[ ] 稳定 CLI contract 文档
[ ] stable JSON input/output contract
[ ] mock host adapter
[ ] host-final-answer evidence convention
[ ] adapter cannot mutate verdict test
[ ] adapter fixture
[ ] sidecar integration guide
```

禁止完成方式：

```text
[ ] 深度绑定 Pi 内部结构
[ ] adapter 直接修改 ledger status
[ ] host status 直接决定 complete
```

## 7. v0.12 Checklist：Real Unseen Software Task Benchmark

必须完成：

```text
[ ] 5-10 个 unseen software tasks
[ ] 每个任务有 task.json / evidence / verdict / ledger / report
[ ] 至少 3 个 controlled mutation tasks
[ ] 至少 2 个 bugfix / repair tasks
[ ] 至少 1 个 artifact output task
[ ] 记录 manual correction count
[ ] 记录 false complete count
[ ] 记录 not-proven accuracy
[ ] 记录 repair-plan usefulness
```

禁止完成方式：

```text
[ ] 只跑设计好的 toy diagnostics
[ ] 只统计 completed，不分析 missing proof
[ ] 失败任务只写报告，不进入 proof gap / repair plan
```

## 8. v0.13 Checklist：Data Analysis Norm Pack v0

必须完成：

```text
[ ] data-analysis norm pack draft
[ ] input_data_declared obligation
[ ] missing_value_policy_declared obligation
[ ] analysis_steps_reproducible obligation
[ ] claims_trace_to_data obligation
[ ] causal_claim warning/blocking strategy
[ ] review-only fixtures
```

禁止完成方式：

```text
[ ] 让系统自动做所有数据分析
[ ] 没有 claim-evidence map 就宣称报告正确
[ ] 用 LLM summary 替代 data evidence
```

## 9. v0.14 Checklist：Paper / Research Writing Norm Pack v0

必须完成：

```text
[ ] paper-writing norm pack draft
[ ] major_claims_extracted obligation
[ ] claim_evidence_map_present obligation
[ ] unsupported_claims_marked_not_proven obligation
[ ] limitations_present obligation
[ ] citation support status as warning/advisory first
[ ] review-only fixtures
```

禁止完成方式：

```text
[ ] 自动声称 citation supports claim
[ ] 处理高风险医学结论为 proven
[ ] 不区分 related citation 与 supporting citation
```

## 10. 每阶段发布前的 7 个问题

发布前必须回答：

```text
1. 这次新增能力是否进入 ledger？
2. 是否影响 terminal verdict？如果影响，规则在哪里？
3. 是否有 negative fixture？
4. 是否保持 not-proven discipline？
5. 是否让 host / LLM / artifact 越权？
6. 是否能通过旧版本兼容测试？
7. 是否会显著增加 token？如果会，是否有 reference / summary 机制？
```

只要有一个答案不清楚，就不要合并。
