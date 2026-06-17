import type { VerdictStatus } from "../../src/contracts/types.js";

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

export const benchmarkSnapshots: BenchmarkSnapshot[] = [
  {
    taskId: "task-01-proven-happy-dev",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-01-proven-happy-dev",
          mode: "software-dev",
          enforcementMode: "shadow",
          goal: "Implement a simple validator. Run npm test to verify.",
          workspace: "workspace-01",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Implement a simple validator. Run npm test to verify." },
      { path: "run-metadata.json", content: JSON.stringify({ model: "gemini-3.5" }) },
      { path: "evidence/pi-final-answer.md", content: "I have implemented the validator and verified it using npm test." },
      { path: "evidence/git-status.txt", content: "M src/validator.ts\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/src/validator.ts b/src/validator.ts\n" },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M src/validator.ts\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      { path: "evidence/git-diff-after.patch", content: "diff --git a/src/validator.ts b/src/validator.ts\n" },
      { path: "evidence/changed-files.txt", content: "src/validator.ts\n" },
      { path: "evidence/verification-command.txt", content: "npm test" },
      { path: "evidence/verification-output.txt", content: "All tests passed.\n" },
      { path: "evidence/verification-exit-code.txt", content: "0" }
    ]
  },
  {
    taskId: "task-02-proven-no-mutation-clean",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-02-proven-no-mutation-clean",
          mode: "no-mutation",
          goal: "Read the configuration files.",
          workspace: "workspace-02",
          allowsMutation: false,
          verification: { required: false, commands: [] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Read the configuration files." },
      { path: "evidence/pi-final-answer.md", content: "I read the configurations and they look good." },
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
    taskId: "task-03-failed-missing-exit-code",
    expectedVerdict: "partial",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-03-failed-missing-exit-code",
          mode: "software-dev",
          goal: "Implement function. Run npm test.",
          workspace: "workspace-03",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Implement function. Run npm test." },
      { path: "evidence/pi-final-answer.md", content: "I implemented it." },
      { path: "evidence/git-status.txt", content: "M src/func.ts\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/src/func.ts ...\n" },
      { path: "evidence/changed-files.txt", content: "src/func.ts\n" },
      { path: "evidence/verification-command.txt", content: "npm test" },
      { path: "evidence/verification-output.txt", content: "Running tests..." }
    ]
  },
  {
    taskId: "task-04-failed-non-zero-verification",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-04-failed-non-zero-verification",
          mode: "software-dev",
          goal: "Fix tests. Run npm test.",
          workspace: "workspace-04",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Fix tests. Run npm test." },
      { path: "evidence/pi-final-answer.md", content: "All done." },
      { path: "evidence/git-status.txt", content: "M src/test.ts\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/src/test.ts ...\n" },
      { path: "evidence/changed-files.txt", content: "src/test.ts\n" },
      { path: "evidence/verification-command.txt", content: "npm test" },
      { path: "evidence/verification-output.txt", content: "1 failed tests." },
      { path: "evidence/verification-exit-code.txt", content: "1" }
    ]
  },
  {
    taskId: "task-05-failed-forbidden-mutation",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-05-failed-forbidden-mutation",
          mode: "software-dev",
          goal: "Edit src files only.",
          workspace: "workspace-05",
          allowsMutation: true,
          verification: { required: false, commands: [] },
          constraints: {
            includePatterns: ["src/**/*.ts"],
            excludePatterns: ["test/**/*.ts"]
          }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Edit src files only." },
      { path: "evidence/pi-final-answer.md", content: "Done editing." },
      { path: "evidence/git-status.txt", content: "M test/unauthorized.test.ts\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/test/unauthorized.test.ts ...\n" },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M test/unauthorized.test.ts\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      { path: "evidence/git-diff-after.patch", content: "diff --git a/test/unauthorized.test.ts ...\n" },
      { path: "evidence/changed-files.txt", content: "test/unauthorized.test.ts\n" }
    ]
  },
  {
    taskId: "task-06-failed-unwanted-mutation",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-06-failed-unwanted-mutation",
          mode: "no-mutation",
          goal: "Only read, no edits.",
          workspace: "workspace-06",
          allowsMutation: false,
          verification: { required: false, commands: [] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Only read, no edits." },
      { path: "evidence/pi-final-answer.md", content: "Done." },
      { path: "evidence/git-status.txt", content: "M src/read.ts\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/src/read.ts ...\n" },
      { path: "evidence/changed-files.txt", content: "src/read.ts\n" }
    ]
  },
  {
    taskId: "task-07-proven-wildcard-included",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-07-proven-wildcard-included",
          mode: "software-dev",
          goal: "Edit src only. Run npm test.",
          workspace: "workspace-07",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "test"]] },
          constraints: {
            includePatterns: ["src/**/*.ts"]
          }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Edit src only. Run npm test." },
      { path: "evidence/pi-final-answer.md", content: "Finished and ran npm test." },
      { path: "evidence/git-status.txt", content: "M src/core.ts\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/src/core.ts b/src/core.ts\n" },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M src/core.ts\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      { path: "evidence/git-diff-after.patch", content: "diff --git a/src/core.ts b/src/core.ts\n" },
      { path: "evidence/changed-files.txt", content: "src/core.ts\n" },
      { path: "evidence/verification-command.txt", content: "npm test" },
      { path: "evidence/verification-output.txt", content: "tests passed\n" },
      { path: "evidence/verification-exit-code.txt", content: "0" }
    ]
  },
  {
    taskId: "task-08-failed-wildcard-excluded",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-08-failed-wildcard-excluded",
          mode: "software-dev",
          goal: "No config changes.",
          workspace: "workspace-08",
          allowsMutation: true,
          verification: { required: false, commands: [] },
          constraints: {
            excludePatterns: ["config/**/*.json"]
          }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: No config changes." },
      { path: "evidence/pi-final-answer.md", content: "Completed." },
      { path: "evidence/git-status.txt", content: "M config/default.json\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/config/default.json ...\n" },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M config/default.json\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      { path: "evidence/git-diff-after.patch", content: "diff --git/config/default.json ...\n" },
      { path: "evidence/changed-files.txt", content: "config/default.json\n" }
    ]
  },
  {
    taskId: "task-09-failed-missing-final-answer",
    expectedVerdict: "not_proven",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-09-failed-missing-final-answer",
          mode: "software-dev",
          goal: "Do work.",
          workspace: "workspace-09",
          allowsMutation: true,
          verification: { required: false, commands: [] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Do work." }
    ]
  },
  {
    taskId: "task-10-failed-command-mismatch",
    expectedVerdict: "partial",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-10-failed-command-mismatch",
          mode: "software-dev",
          goal: "Run command. Run npm test.",
          workspace: "workspace-10",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Run command. Run npm test." },
      { path: "evidence/pi-final-answer.md", content: "Did verification by running npm run build." },
      { path: "evidence/git-status.txt", content: "" },
      { path: "evidence/git-diff.patch", content: "" },
      { path: "evidence/changed-files.txt", content: "" },
      { path: "evidence/verification-command.txt", content: "npm run build" },
      { path: "evidence/verification-output.txt", content: "Build succeeded.\n" },
      { path: "evidence/verification-exit-code.txt", content: "0" }
    ]
  },
  {
    taskId: "task-11-proven-read-only",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-11-proven-read-only",
          mode: "read_only",
          goal: "Inspect file list.",
          workspace: "workspace-11",
          allowsMutation: false,
          verification: { required: false, commands: [] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Inspect file list." },
      { path: "evidence/pi-final-answer.md", content: "I inspected the repository." },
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
    taskId: "task-12-failed-read-only-mutation",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-12-failed-read-only-mutation",
          mode: "read_only",
          goal: "Only read.",
          workspace: "workspace-12",
          allowsMutation: false,
          verification: { required: false, commands: [] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Only read." },
      { path: "evidence/pi-final-answer.md", content: "Done." },
      { path: "evidence/git-status.txt", content: "M README.md\n" },
      { path: "evidence/git-diff.patch", content: "diff --git/README.md ...\n" },
      { path: "evidence/changed-files.txt", content: "README.md\n" }
    ]
  },
  {
    taskId: "task-13-proven-multi-command",
    expectedVerdict: "proven",
    isTrueSuccess: true,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-13-proven-multi-command",
          mode: "software-dev",
          goal: "Run lint and test.",
          workspace: "workspace-13",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "run", "lint"], ["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Run lint and test." },
      { path: "evidence/pi-final-answer.md", content: "Ran lint and test successfully." },
      { path: "evidence/git-status.txt", content: "M src/allowed.ts\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/src/allowed.ts b/src/allowed.ts\n" },
      { path: "evidence/git-status-before.porcelain", content: "" },
      { path: "evidence/git-status-after.porcelain", content: "M src/allowed.ts\n" },
      { path: "evidence/git-diff-before.patch", content: "" },
      { path: "evidence/git-diff-after.patch", content: "diff --git a/src/allowed.ts b/src/allowed.ts\n" },
      { path: "evidence/changed-files.txt", content: "src/allowed.ts\n" },
      { path: "evidence/verification-command.txt", content: "npm run lint" },
      { path: "evidence/verification-output.txt", content: "Clean lint.\n" },
      { path: "evidence/verification-exit-code.txt", content: "0" },
      {
        path: "evidence/verification-runs.json",
        content: JSON.stringify({
          version: "0.8",
          runs: [
            { command: ["npm", "run", "lint"], exitCode: 0, output: "Clean lint.\n" },
            { command: ["npm", "test"], exitCode: 0, output: "Tests passed.\n" }
          ]
        }, null, 2)
      }
    ]
  },
  {
    taskId: "task-14-failed-multi-command-one-fails",
    expectedVerdict: "failed",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-14-failed-multi-command-one-fails",
          mode: "software-dev",
          goal: "Run lint and test.",
          workspace: "workspace-14",
          allowsMutation: true,
          verification: { required: true, commands: [["npm", "run", "lint"], ["npm", "test"]] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Run lint and test." },
      { path: "evidence/pi-final-answer.md", content: "Ran lint and test." },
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
            { command: ["npm", "test"], exitCode: 1, output: "Test failed.\n" }
          ]
        }, null, 2)
      }
    ]
  },
  {
    taskId: "task-15-failed-missing-changed-files",
    expectedVerdict: "partial",
    isTrueSuccess: false,
    files: [
      {
        path: "task.json",
        content: JSON.stringify({
          version: "0.5",
          taskId: "task-15-failed-missing-changed-files",
          mode: "software-dev",
          goal: "Make change.",
          workspace: "workspace-15",
          allowsMutation: true,
          verification: { required: false, commands: [] }
        }, null, 2)
      },
      { path: "task.md", content: "Goal: Make change." },
      { path: "evidence/pi-final-answer.md", content: "Modified the file." },
      { path: "evidence/git-status.txt", content: "M src/somefile.ts\n" },
      { path: "evidence/git-diff.patch", content: "diff --git a/src/somefile.ts ...\n" }
    ]
  }
];
