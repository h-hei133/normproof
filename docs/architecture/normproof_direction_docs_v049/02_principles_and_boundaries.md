# 原则与边界

## 原则 1：host claim 不等于 proof

Host 可以声明 complete，但这个声明本身不能证明任务完成。

NormProof 的价值在于检查可验证证据，而不是相信 host 的自然语言总结。

## 原则 2：Truth surface 仍是 verdict 和 ledger

当前阶段必须保持：

- verdict.json 是最终判断面。
- ledger.json 是证据登记与绑定面。
- feedback packet 只是中途反馈，不是最终 proof surface。

Feedback metadata 不得写入 ledger evidenceRegistry 或 evidenceBindings。

## 原则 3：Evidence authority 必须分层

证据权威性仍按 A0 到 A4 区分：

- A0：deterministic evidence。
- A1：strong structured evidence。
- A2：external but less deterministic evidence。
- A3：host-provided structured claim。
- A4：host self-claim。

Blocking obligations 不能只靠 A3 或 A4 满足。

## 原则 4：RunInputs 继续冻结

RunInputs 只能保持当前稳定形状：

- runId
- taskText
- taskAllowsMutation
- evidences

Host feedback loop 不能通过偷偷扩 RunInputs 来实现。

## 原则 5：Norm Pack 与 Adapter 分工明确

Norm Pack 负责声明：

- obligations
- applicability
- severity
- required evidence
- feedback template

Adapter 负责整理 external state：

- scan
- read
- command result metadata
- normalized pointers

Norm Pack 不读文件，不执行命令，不决定 runtime truth。

Adapter 不决定 terminal truth。

## 原则 6：Feedback 是中途控制信号，不是 proof

GateFeedbackPacket 的作用是告诉 host：

- 哪些 obligation 仍 open。
- 缺什么 compact evidence。
- 可以做哪些 repair action。
- 下一步能否继续。

它不能代替 verdict。

它不能直接让 obligation close。

它不能写入 proof evidence surfaces。

## 原则 7：先 test-level，再 active integration

当前正确推进顺序是：

1. Contract。
2. Profile。
3. Fixture。
4. Builder。
5. Exchange harness。
6. Loop harness。
7. Adapter boundary。
8. Adapter test harness。
9. Self-hosted dry run。
10. Active integration。

现在项目处于第 6 步之后。

## 永久边界

以下边界除非单独设 milestone，否则不能破：

- 不改变 benchmark totals。
- 不改变 data-analysis-review-v0 proof behavior。
- 不改变 software benchmark expected result。
- 不让 raw content 进入 feedback metadata。
- 不增加 heavy dependency。
- 不隐藏运行 benchmark runner 作为 contract test fallback。
