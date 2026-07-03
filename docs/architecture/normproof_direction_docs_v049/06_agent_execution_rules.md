# Agent 执行规范

## 任务前必须确认

Agent 在开始实现前，必须先确认：

1. 当前 milestone 是文档、contract、harness、adapter boundary，还是 runtime integration。
2. 是否允许改 runtime。
3. 是否允许改 benchmark expected totals。
4. 是否允许新增 public artifact。
5. 是否需要保持 metadata-only。

默认答案应该是保守的：

- 不改 runtime。
- 不改 benchmark totals。
- 不改 proof truth。
- 不加 heavy dependency。

## 必用工具

Agent 应充分使用：

- Serena MCP：用于代码库检索、符号定位、测试定位、最小编辑。
- Superpowers Plugin：用于 spec、plan、implementation、review。

工具的输出不等于 proof evidence。

## 编辑原则

优先最小改动。

优先新增 focused tests。

优先复用现有 validators。

不要为了通过测试而弱化 contract。

不要在 contract tests 中隐藏运行 benchmark runner。

如果 generated artifacts 缺失，应给出清楚错误，让开发者显式运行相关命令。

## 禁止事项

除非 milestone 明确允许，否则不要做：

- active host loop execution。
- active runtime verifier。
- active project-development enforcement。
- server、daemon、database、UI、network service。
- heavy dependency。
- raw command output 写入 feedback metadata。
- raw file body 写入 feedback metadata。
- raw diff body 写入 feedback metadata。
- feedback packet 写入 ledger evidenceRegistry。
- feedback packet 写入 ledger evidenceBindings。
- feedback metadata 进入 context bundle evidenceCards。
- feedback metadata 进入 context bundle requiredEvidence。

## 验收命令

每个 milestone 完成前，默认运行：

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

全部通过后才允许提交。

## 最终报告格式

Agent 完成后报告：

- Status
- Commit
- Modified files
- Commands run
- Implemented
- Known notes

## 漂移检查

每个 milestone 都要问：

1. 这是否让 host feedback loop 更接近真实 host 交互？
2. 是否仍保持 verdict 和 ledger 的 proof truth 地位？
3. 是否有 feedback metadata 污染 proof surfaces？
4. 是否改变了 benchmark totals？
5. 是否引入 runtime 行为？
6. 是否只是增加更多 metadata，却没有推进 adapter 或 loop 行为？

如果第 6 个问题答案是 yes，应该暂停，重新收敛目标。

## 下一步任务建议格式

后续 GOAL.md 应该包含：

- Purpose
- Hard Boundaries
- Required Work
- Required Tests
- Verification
- Commit

Prompt 应该简洁，讲重点，并明确：

- 使用 Serena MCP。
- 使用 Superpowers Plugin。
- 允许完成后提交。
- 不改变 runtime truth。
- 不改变 benchmark totals。
