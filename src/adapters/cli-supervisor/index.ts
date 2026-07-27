export {
  attachSupervisor,
  type AttachSupervisorOptions,
  type AttachedSupervisor,
  type SpawnAgentFn,
  type SupervisorIo,
  type VerificationConfig
} from "./supervisor.js";
export { parseInternalAttachArgs, runInternalAttach, type InternalAttachArgs } from "./cli.js";
export {
  startInternalAttach,
  type StartInternalAttachResult
} from "./internal-attach/session-start.js";
export {
  parseStableCommand,
  resolveStableAttachManifest,
  StableInvocationError,
  type StableCommand,
  type StableManifestSelection
} from "./stable-attach/command.js";
export { ATTACH_EXIT_STATUS } from "./stable-attach/entry.js";
export {
  STABLE_ATTACH_SCHEMA,
  type StableAttachEvent
} from "./stable-attach/output.js";
