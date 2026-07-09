# v2 分阶段实现与测试规划

## 1. 实现原则

1. 先做 CLI agent supervisor。
2. 先做 checkpoint，再做自动化。
3. 先做 JSON protocol，再做 UI 美化。
4. 先做软件/项目开发，再做数据库开发。
5. 每个阶段必须有 doc lock 和 tests。
6. 不把 metadata 提升为 proof evidence。

## 2. Phase 0：规划与文档锁

目标：建立 v2 文档包与测试锁。

产物：

1. v2 master plan
2. product definition
3. version roadmap
4. CLI supervisor design
5. checkpoint protocol
6. JSON protocol
7. observation / verification design
8. domain profiles plan
9. risk and non-goals

测试：

1. docs exist test
2. docs mention key non-goals
3. docs mention `verdict.json` and `ledger.json`
4. docs mention `np attach`

## 3. Phase 1：CLI supervisor skeleton

目标：实现 `np attach <agent-cli>` 的最小骨架。

产物：

1. CLI entry
2. session state
3. PTY process launch
4. stdin/stdout proxy
5. `/np status`
6. fixture agent CLI

测试：

1. launches fixture agent
2. forwards input
3. forwards output
4. intercepts `/np status`
5. agent process exit handled

## 4. Phase 2：Checkpoint protocol

目标：实现 checkpoint schema 与 local storage。

产物：

1. checkpoint contracts
2. checkpoint writer
3. checkpoint reader
4. parent chain
5. workspace revision strategy
6. stale detection helper

测试：

1. valid checkpoint accepted
2. unknown fields rejected
3. parent chain stable
4. workspace revision changes detected
5. stale repair target detected

## 5. Phase 3：Workspace observation

目标：对 git workspace 做受控 observation。

产物：

1. git status capture
2. changed files summary
3. diff file writer
4. diff hash
5. allowed path policy
6. forbidden path detection

测试：

1. changed files captured
2. diff pointer written
3. large diff bounded
4. forbidden path mutation blocked
5. allowed paths pass
6. no raw content in compact packets

## 6. Phase 4：Verification capture

目标：运行白名单 verification commands 并转成 evidence pointers。

产物：

1. verification policy
2. command whitelist validator
3. command runner
4. exit code capture
5. bounded output writer
6. verification checkpoint

测试：

1. allowed command runs
2. unlisted command rejected
3. exit code captured
4. stdout bounded
5. stderr bounded
6. timeout handled
7. command metadata written

## 7. Phase 5：Gate integration

目标：将 checkpoint observation 转入 proof evaluation。

产物：

1. gate input builder
2. evidence pointer mapping
3. proof runtime invocation
4. gate result builder
5. open obligations summary

测试：

1. missing evidence produces repair_required
2. complete evidence produces continue_allowed
3. forbidden mutation produces blocked
4. failed evidence read produces failed or gap
5. host claim cannot close A0 obligation

## 8. Phase 6：Repair packet and injection

目标：把 gate result 转换为 agent-facing JSON repair packet 并注入 agent。

产物：

1. repair packet contract
2. repair builder
3. repair stale checker
4. `/np repair`
5. `/np send-repair`
6. injection writer

测试：

1. repair packet valid
2. repair packet stable
3. stale packet rejected
4. injection sent to fixture agent
5. blocked packet not auto-sent

## 9. Phase 7：Multi-round repair loop

目标：跑通一轮以上 agent repair。

产物：

1. loop controller
2. repair checkpoint
3. repeated gate
4. final candidate checkpoint

测试：

1. repair_required → repair → continue_allowed
2. repair_required → stale → reobserve
3. blocked requires approval
4. failed stops loop

## 10. Phase 8：Domain profiles

目标：实现 early software/project/database profiles。

产物：

1. project-development-v2 profile
2. software-development-v2 profile
3. database-development-v2 draft profile
4. repair templates
5. domain fixtures

测试：

1. project docs task
2. software code task
3. database migration dry-run task
4. required evidence mapping

## 11. Phase 9：Self-development dogfood

目标：NormProof 用 v2 supervisor 完成自己的一个真实开发任务。

必须记录：

1. task
2. allowed paths
3. agent CLI used
4. checkpoint chain
5. repair packets
6. verification evidence
7. final verdict
8. ledger path
9. manual approvals
10. remaining gaps

## 12. Phase 10：Release hardening

目标：把 v2 收敛为内部可用版本。

产物：

1. release marker
2. runbook
3. troubleshooting guide
4. examples
5. test coverage report
6. security notes

测试：

1. full test
2. typecheck
3. benchmark, if still relevant
4. dogfood replay
5. docs lock
6. command help snapshot
7. artifact validation
