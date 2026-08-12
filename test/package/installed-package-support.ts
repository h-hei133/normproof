/**
 * What the installed-workflow dogfood shares with the package acceptance harness.
 *
 * One barrel rather than a deep import, so the dogfood depends on a named surface instead of on the
 * acceptance harness's internals. Entries removed with the supervisor's installed surface —
 * `verifyInstalledTerminal`, `leaseExists`, and the stable-output record readers — are gone rather than
 * kept as exports pointing at retired machinery.
 */
export {
  InstalledProcess,
  cleanupInstalledProcesses,
  createAndInspectArchive,
  externalCommandDeadlineMs,
  gitStatus,
  installArchive,
  npmCommand,
  parsePackRecord,
  repositoryRoot,
  runCommand
} from "./package-acceptance.js";

export type { ExitStatus, PackFile, PackRecord } from "./package-acceptance.js";
