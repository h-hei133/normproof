# v2 初期领域 Profile 规划

## 1. 原则

NormProof 的长期目标是多领域 norm runtime，但 v2 初期必须聚焦。

早期领域：

1. 软件开发。
2. 数据库开发。
3. 项目开发。

优先级：

```text
project-development-v2 + software-development-v2
  ↓
database-development-v2
  ↓
其他领域
```

## 2. software-development-v2

### 2.1 目标

验证 agent 是否以可审计方式完成软件开发任务。

### 2.2 核心 obligations

1. changed files evidence exists
2. diff evidence exists
3. allowed mutation paths respected
4. forbidden paths untouched or approved
5. typecheck passed when required
6. tests passed when required
7. build passed when required
8. dependency changes require approval
9. public API changes require summary and tests
10. completion claim supported by evidence

### 2.3 Required evidence

1. `changed_files`
2. `git_diff`
3. `typecheck_command`
4. `typecheck_exit_code`
5. `test_command`
6. `test_exit_code`
7. `build_exit_code`, optional by task
8. `dependency_change_summary`, if package files changed

## 3. database-development-v2

### 3.1 目标

验证 agent 对数据库 schema、migration、query 或 data workflow 的修改是否安全、可回滚、可验证。

### 3.2 核心 obligations

1. migration file evidence exists
2. schema diff evidence exists
3. destructive change detection runs
4. rollback path exists when required
5. migration test passed
6. seed data change reviewed
7. production credential access denied
8. query behavior verified
9. transaction safety considered
10. completion claim supported by evidence

### 3.3 Required evidence

1. `migration_files_changed`
2. `schema_diff`
3. `migration_command`
4. `migration_exit_code`
5. `rollback_plan`
6. `db_test_exit_code`
7. `destructive_change_approval`, if required

## 4. project-development-v2

### 4.1 目标

支持 NormProof 自我开发和项目级治理任务。

### 4.2 核心 obligations

1. task manifest exists
2. allowed mutation paths defined
3. implementation evidence returned
4. docs updated when behavior changes
5. tests added or updated when behavior changes
6. benchmark evidence supplied when benchmark logic changes
7. release note / runbook updated when release surface changes
8. dogfood record created for major workflow changes
9. final proof review separated from preview metadata
10. completion claim supported by evidence

### 4.3 Required evidence

1. `changed_files`
2. `git_diff`
3. `typecheck_exit_code`
4. `test_exit_code`
5. `doc_lock_test_exit_code`, when docs changed
6. `benchmark_exit_code`, when benchmark affected
7. `dogfood_run_record`, when workflow behavior changed

## 5. Profile implementation strategy

每个 profile 应包含：

1. profile id
2. version
3. obligations
4. required evidence ids
5. closure rules
6. authority requirements
7. repair templates
8. safety policy
9. tests
10. fixtures

## 6. 自我开发优先级

NormProof v2 必须先能用 project-development-v2 和 software-development-v2 支撑自己的开发。

验收：

```text
NormProof 用 np attach 包裹一个 CLI agent，完成一个真实 NormProof 改动，跑通 checkpoint → repair → final proof。
```

## 7. 不做的领域

v2 MVP 不做：

1. paper writing
2. data analysis
3. legal review
4. medical workflow
5. generic office automation

这些领域可以复用未来 v2 架构，但不是当前优先级。
