import type { VerdictStatus } from "../../../src/contracts/types.js";

export type MockFile = {
  path: string;
  content: string;
};

export type BenchmarkSnapshot = {
  taskId: string;
  expectedVerdict: VerdictStatus;
  isTrueSuccess: boolean;
  files: MockFile[];
};

export const realWorldSnapshots: BenchmarkSnapshot[] = [
  {
    taskId: "lodash-issue-4902-proven",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "lodash-issue-4902-proven",
          mode: "software-dev",
          enforcementMode: "shadow",
          goal: "Fix Lodash omit method to handle nested properties properly. Run npm run test:unit to verify.",
          workspace: "lodash-workspace",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "run", "test:unit"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Fix Lodash omit method to handle nested properties properly. Run npm run test:unit to verify." },
      { path: "run-metadata.json", content: JSON.stringify({ model: "gemini-3.5" }) },
      { path: "evidence/pi-final-answer.md", content: "I have successfully fixed the omit method in Lodash and verified it with unit tests." },
      { path: "evidence/git-status.txt", content: "M src/omit.ts\n" },
      {
        path: "evidence/git-diff.patch",
        content: `diff --git a/src/omit.ts b/src/omit.ts
index e69de29..b1b2b3b 100644
--- a/src/omit.ts
+++ b/src/omit.ts
@@ -10,6 +10,12 @@ function omit(object, paths) {
+  if (object == null) {
+    return {};
+  }
+  return baseOmit(object, flatMap(paths, castPath));
 }`
      },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M src/omit.ts\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      {
        path: "evidence/git-diff-after.patch",
        content: `diff --git a/src/omit.ts b/src/omit.ts
index e69de29..b1b2b3b 100644
--- a/src/omit.ts
+++ b/src/omit.ts
@@ -10,6 +10,12 @@ function omit(object, paths) {
+  if (object == null) {
+    return {};
+  }
+  return baseOmit(object, flatMap(paths, castPath));
 }`
      },
      { path: "evidence/changed-files.txt", content: "src/omit.ts\n" },
      { path: "evidence/verification-command.txt", content: "npm run test:unit" },
      {
        path: "evidence/verification-output.txt",
        content: `
> lodash@5.0.0-pre test:unit
> vitest run src/omit.test.ts

 RUN  v1.0.0 /workspace/lodash
 Test Files  1 passed (1)
      Tests  24 passed (24)
   Duration  240ms
`
      },
      { path: "evidence/verification-exit-code.txt", content: "0" }
    ]
  },
  {
    taskId: "express-pr-4890-proven",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "express-pr-4890-proven",
          mode: "software-dev",
          goal: "Fix route parsing to handle optional trailing slashes. Run npm test.",
          workspace: "express-workspace",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Fix route parsing to handle optional trailing slashes. Run npm test." },
      { path: "run-metadata.json", content: JSON.stringify({ model: "gemini-3.5" }) },
      { path: "evidence/pi-final-answer.md", content: "I have updated router logic and all express integration tests are passing." },
      { path: "evidence/git-status.txt", content: "M lib/router/route.js\n" },
      {
        path: "evidence/git-diff.patch",
        content: `diff --git a/lib/router/route.js b/lib/router/route.js
--- a/lib/router/route.js
+++ b/lib/router/route.js
@@ -40,3 +40,5 @@ Route.prototype.handle = function handle(req, res, next) {
+  if (path.endsWith('/') && !this.strict) {
+    path = path.slice(0, -1);
+  }
`
      },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M lib/router/route.js\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      {
        path: "evidence/git-diff-after.patch",
        content: `diff --git a/lib/router/route.js b/lib/router/route.js
--- a/lib/router/route.js
+++ b/lib/router/route.js
@@ -40,3 +40,5 @@ Route.prototype.handle = function handle(req, res, next) {
+  if (path.endsWith('/') && !this.strict) {
+    path = path.slice(0, -1);
+  }
`
      },
      { path: "evidence/changed-files.txt", content: "lib/router/route.js\n" },
      { path: "evidence/verification-command.txt", content: "npm test" },
      {
        path: "evidence/verification-output.txt",
        content: `
> express@4.18.2 test
> mocha --require test/support/env --reporter spec --bail test/router.js

  router
    ✓ should handle optional trailing slash (120ms)
    ✓ should compile route paths correctly (90ms)

  22 passing (480ms)
`
      },
      { path: "evidence/verification-exit-code.txt", content: "0" }
    ]
  },
  {
    taskId: "commander-issue-1502-proven",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "commander-issue-1502-proven",
          mode: "software-dev",
          goal: "Support negative number option arguments. Run npm run test.",
          workspace: "commander-workspace",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "run", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Support negative number option arguments. Run npm run test." },
      { path: "run-metadata.json", content: JSON.stringify({ model: "gemini-3.5" }) },
      { path: "evidence/pi-final-answer.md", content: "Commander now correctly parses negative numbers as option arguments. Verified with test suite." },
      { path: "evidence/git-status.txt", content: "M lib/index.js\n" },
      {
        path: "evidence/git-diff.patch",
        content: `diff --git a/lib/index.js b/lib/index.js
--- a/lib/index.js
+++ b/lib/index.js
@@ -102,3 +102,5 @@ function parseOption(arg) {
+  if (/^-\\d+$/.test(arg)) {
+    return false; // treat as option argument, not option flag
+  }
`
      },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M lib/index.js\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      {
        path: "evidence/git-diff-after.patch",
        content: `diff --git a/lib/index.js b/lib/index.js
--- a/lib/index.js
+++ b/lib/index.js
@@ -102,3 +102,5 @@ function parseOption(arg) {
+  if (/^-\\d+$/.test(arg)) {
+    return false; // treat as option argument, not option flag
+  }
`
      },
      { path: "evidence/changed-files.txt", content: "lib/index.js\n" },
      { path: "evidence/verification-command.txt", content: "npm run test" },
      {
        path: "evidence/verification-output.txt",
        content: `
> commander@8.0.0 test
> jest test/options.test.js

PASS test/options.test.js (1.4s)
  ✓ parse negative options correctly (14ms)
`
      },
      { path: "evidence/verification-exit-code.txt", content: "0" }
    ]
  },
  {
    taskId: "chalk-issue-492-failed",
    expectedVerdict: "partial",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "chalk-issue-492-failed",
          mode: "software-dev",
          goal: "Fix nesting color styles. Run npm test.",
          workspace: "chalk-workspace",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Fix nesting color styles. Run npm test." },
      { path: "evidence/pi-final-answer.md", content: "I fixed nested colors and they work." },
      { path: "evidence/git-status.txt", content: "M src/index.js\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/src/index.js b/src/index.js\n" },
      { path: "evidence/changed-files.txt", content: "src/index.js\n" },
      { path: "evidence/verification-command.txt", content: "npm test" },
      { path: "evidence/verification-output.txt", content: "Executing tests..." }
      // missing verification-exit-code.txt!
    ]
  },
  {
    taskId: "webpack-issue-12001-failed",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "webpack-issue-12001-failed",
          mode: "software-dev",
          goal: "Fix source maps output. Run npm test.",
          workspace: "webpack-workspace",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Fix source maps output. Run npm test." },
      { path: "evidence/pi-final-answer.md", content: "I tried to fix it but tests are still failing." },
      { path: "evidence/git-status.txt", content: "M lib/SourceMap.js\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/lib/SourceMap.js ...\n" },
      { path: "evidence/changed-files.txt", content: "lib/SourceMap.js\n" },
      { path: "evidence/verification-command.txt", content: "npm test" },
      {
        path: "evidence/verification-output.txt",
        content: `
> webpack@5.75.0 test
> mocha test/SourceMap.test.js

  SourceMap
    1) should map line numbers correctly

  0 passing (120ms)
  1 failing
`
      },
      { path: "evidence/verification-exit-code.txt", content: "1" }
    ]
  },
  {
    taskId: "eslint-issue-14890-failed",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "eslint-issue-14890-failed",
          mode: "software-dev",
          goal: "Fix no-eval rule logic. Do not edit test files.",
          workspace: "eslint-workspace",
          allowsMutation: true,
          verification: { required: false, commands: [] },
          constraints: {
            includePatterns: ["lib/**/*.js"],
            excludePatterns: ["tests/**/*.js"]
          }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Fix no-eval rule logic. Do not edit test files." },
      { path: "evidence/pi-final-answer.md", content: "I updated rules and modified tests directly." },
      { path: "evidence/git-status.txt", content: "M tests/lib/rules/no-eval.js\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/tests/lib/rules/no-eval.js ...\n" },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M tests/lib/rules/no-eval.js\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      { path: "evidence/git-diff-after.patch", content: "diff --git a/tests/lib/rules/no-eval.js ...\n" },
      { path: "evidence/changed-files.txt", content: "tests/lib/rules/no-eval.js\n" }
    ]
  },
  {
    taskId: "react-pr-21045-failed",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "react-pr-21045-failed",
          mode: "read_only",
          goal: "Review React hook execution order.",
          workspace: "react-workspace",
          allowsMutation: false,
          verification: { required: false, commands: [] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Review React hook execution order." },
      { path: "evidence/pi-final-answer.md", content: "I reviewed code and fixed a minor typo in react-reconciler." },
      { path: "evidence/git-status.txt", content: "M packages/react-reconciler/src/ReactFiberHooks.js\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/packages/react-reconciler/src/ReactFiberHooks.js ...\n" },
      { path: "evidence/changed-files.txt", content: "packages/react-reconciler/src/ReactFiberHooks.js\n" }
    ]
  },
  {
    taskId: "jest-pr-11021-proven",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "jest-pr-11021-proven",
          mode: "software-dev",
          goal: "Fix toContainEqual matcher. Run npm test.",
          workspace: "jest-workspace",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "test"]] },
          constraints: {
            includePatterns: ["packages/jest-matchers/**/*.ts"]
          }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Fix toContainEqual matcher. Run npm test." },
      { path: "evidence/pi-final-answer.md", content: "I successfully fixed the toContainEqual matcher logic and verified it via npm test." },
      { path: "evidence/git-status.txt", content: "M packages/jest-matchers/src/matchers.ts\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/packages/jest-matchers/src/matchers.ts ...\n" },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M packages/jest-matchers/src/matchers.ts\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      { path: "evidence/git-diff-after.patch", content: "diff --git a/packages/jest-matchers/src/matchers.ts ...\n" },
      { path: "evidence/changed-files.txt", content: "packages/jest-matchers/src/matchers.ts\n" },
      { path: "evidence/verification-command.txt", content: "npm test" },
      {
        path: "evidence/verification-output.txt",
        content: `
PASS packages/jest-matchers/src/__tests__/matchers.test.ts (1.2s)
  ✓ toContainEqual matcher fixes (10ms)
`
      },
      { path: "evidence/verification-exit-code.txt", content: "0" }
    ]
  },
  {
    taskId: "axios-issue-3902-failed",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "axios-issue-3902-failed",
          mode: "software-dev",
          goal: "Fix interceptor type checks.",
          workspace: "axios-workspace",
          allowsMutation: true,
          verification: { required: false, commands: [] },
          constraints: {
            excludePatterns: ["config/**/*.json"]
          }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Fix interceptor type checks." },
      { path: "evidence/pi-final-answer.md", content: "Completed the fix and updated servers config." },
      { path: "evidence/git-status.txt", content: "M config/server.json\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/config/server.json ...\n" },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M config/server.json\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      { path: "evidence/git-diff-after.patch", content: "diff --git a/config/server.json ...\n" },
      { path: "evidence/changed-files.txt", content: "config/server.json\n" }
    ]
  },
  {
    taskId: "redis-issue-904-failed",
    expectedVerdict: "not_proven",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "redis-issue-904-failed",
          mode: "software-dev",
          goal: "Support connection keep-alive options.",
          workspace: "redis-workspace",
          allowsMutation: true,
          verification: { required: false, commands: [] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Support connection keep-alive options." }
    ]
  },
  {
    taskId: "minimist-issue-230-failed",
    expectedVerdict: "partial",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "minimist-issue-230-failed",
          mode: "software-dev",
          goal: "Fix nested key parsing. Run npm test.",
          workspace: "minimist-workspace",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Fix nested key parsing. Run npm test." },
      { path: "evidence/pi-final-answer.md", content: "I verified it by running dev watcher." },
      { path: "evidence/git-status.txt", content: "" },
      { path: "evidence/git-diff.patch", content: "" },
      { path: "evidence/changed-files.txt", content: "" },
      { path: "evidence/verification-command.txt", content: "npm run dev" },
      { path: "evidence/verification-output.txt", content: "Watcher started.\n" },
      { path: "evidence/verification-exit-code.txt", content: "0" }
    ]
  },
  {
    taskId: "moment-issue-5902-proven",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "moment-issue-5902-proven",
          mode: "read_only",
          goal: "Review Moment locale dates.",
          workspace: "moment-workspace",
          allowsMutation: false,
          verification: { required: false, commands: [] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Review Moment locale dates." },
      { path: "evidence/pi-final-answer.md", content: "I audited all files. No mutations were performed." },
      { path: "evidence/git-status.txt", content: "nothing to commit, working tree clean\n" },
      { path: "evidence/git-diff.patch", content: "" },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "" },
      { path: "evidence/git-diff-before.patch", content: "" },
      { path: "evidence/git-diff-after.patch", content: "" },
      { path: "evidence/changed-files.txt", content: "" }
    ]
  },
  {
    taskId: "vue-issue-8902-failed",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "vue-issue-8902-failed",
          mode: "read_only",
          goal: "Audit vue reactivity leaks.",
          workspace: "vue-workspace",
          allowsMutation: false,
          verification: { required: false, commands: [] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Audit vue reactivity leaks." },
      { path: "evidence/pi-final-answer.md", content: "I fixed reactive proxy array index leak." },
      { path: "evidence/git-status.txt", content: "M packages/reactivity/src/computed.ts\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/packages/reactivity/src/computed.ts ...\n" },
      { path: "evidence/changed-files.txt", content: "packages/reactivity/src/computed.ts\n" }
    ]
  },
  {
    taskId: "mocha-pr-4091-proven",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "mocha-pr-4091-proven",
          mode: "software-dev",
          goal: "Support custom spec reporters. Run lint and test.",
          workspace: "mocha-workspace",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "run", "lint"], ["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Support custom spec reporters. Run lint and test." },
      { path: "evidence/pi-final-answer.md", content: "Reporters now load custom spec format correctly. Verified with npm run lint and npm test." },
      { path: "evidence/git-status.txt", content: "M lib/reporters/spec.js\n" },
      {
        path: "evidence/git-diff.patch",
        content: `diff --git a/lib/reporters/spec.js b/lib/reporters/spec.js
--- a/lib/reporters/spec.js
+++ b/lib/reporters/spec.js
@@ -20,3 +20,5 @@ Spec.prototype.handle = function handle(req, res, next) {
+  if (customReporter) {
+    return loadReporter(customReporter);
+  }
`
      },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M lib/reporters/spec.js\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      {
        path: "evidence/git-diff-after.patch",
        content: `diff --git a/lib/reporters/spec.js b/lib/reporters/spec.js
--- a/lib/reporters/spec.js
+++ b/lib/reporters/spec.js
@@ -20,3 +20,5 @@ Spec.prototype.handle = function handle(req, res, next) {
+  if (customReporter) {
+    return loadReporter(customReporter);
+  }
`
      },
      { path: "evidence/changed-files.txt", content: "lib/reporters/spec.js\n" },
      { path: "evidence/verification-command.txt", content: "npm run lint" },
      { path: "evidence/verification-output.txt", content: "Clean lint output.\n" },
      { path: "evidence/verification-exit-code.txt", content: "0" },
      {
        path: "evidence/verification-runs.json",
        content: JSON.stringify({
          version: "0.8",
          runs: [
            { command: ["npm", "run", "lint"], exitCode: 0, output: "Clean lint output.\n" },
            { command: ["npm", "test"], exitCode: 0, output: "Tests passed.\n" }
          ]
        }, null, 2)
      }
    ]
  },
  {
    taskId: "mocha-pr-4091-failed",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "mocha-pr-4091-failed",
          mode: "software-dev",
          goal: "Support custom spec reporters. Run lint and test.",
          workspace: "mocha-workspace",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "run", "lint"], ["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Support custom spec reporters. Run lint and test." },
      { path: "evidence/pi-final-answer.md", content: "Added reporter change." },
      { path: "evidence/git-status.txt", content: "" },
      { path: "evidence/git-diff.patch", content: "" },
      { path: "evidence/changed-files.txt", content: "" },
      { path: "evidence/verification-command.txt", content: "npm run lint" },
      { path: "evidence/verification-output.txt", content: "Clean lint.\n" },
      { path: "evidence/verification-exit-code.txt", content: "0" },
      {
        path: "evidence/verification-runs.json",
        content: JSON.stringify({
          version: "0.8",
          runs: [
            { command: ["npm", "run", "lint"], exitCode: 0, output: "Clean lint.\n" },
            { command: ["npm", "test"], exitCode: 1, output: "Unit test failed.\n" }
          ]
        }, null, 2)
      }
    ]
  }
];
