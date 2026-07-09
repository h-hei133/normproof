export type AllowedVerificationCommand = {
  /** Compact command id used by /np verify and evidence binding. */
  commandId: string;
  /** Executable argv only; never a shell string. */
  argv: string[];
};

export type VerificationAllowlist = {
  commands: AllowedVerificationCommand[];
};

export type AllowlistResolveOk = {
  status: "ok";
  command: AllowedVerificationCommand;
};

export type AllowlistResolveFailed = {
  status: "failed";
  reason: "unknown_command_id" | "invalid_argv" | "empty_allowlist";
  message: string;
};

export type AllowlistResolveResult = AllowlistResolveOk | AllowlistResolveFailed;

const COMPACT_ID = /^[a-z][a-z0-9_-]*$/;

/**
 * Resolve an allowlisted verification command by id.
 * Rejects unknown ids and non-argv command shapes.
 */
export function resolveAllowedCommand(
  allowlist: VerificationAllowlist | null | undefined,
  commandId: string
): AllowlistResolveResult {
  if (!allowlist || !Array.isArray(allowlist.commands) || allowlist.commands.length === 0) {
    return {
      status: "failed",
      reason: "empty_allowlist",
      message: "verification allowlist is not configured"
    };
  }
  if (typeof commandId !== "string" || !COMPACT_ID.test(commandId)) {
    return {
      status: "failed",
      reason: "unknown_command_id",
      message: `command id is not a compact identifier: ${String(commandId)}`
    };
  }
  const command = allowlist.commands.find((entry) => entry.commandId === commandId);
  if (!command) {
    return {
      status: "failed",
      reason: "unknown_command_id",
      message: `command id is not allowlisted: ${commandId}`
    };
  }
  if (!Array.isArray(command.argv) || command.argv.length === 0) {
    return {
      status: "failed",
      reason: "invalid_argv",
      message: `allowlisted command ${commandId} has empty argv`
    };
  }
  if (command.argv.some((part) => typeof part !== "string" || part.length === 0)) {
    return {
      status: "failed",
      reason: "invalid_argv",
      message: `allowlisted command ${commandId} has invalid argv entries`
    };
  }
  // Reject obvious shell-string misuse (single argv containing shell metacharacters with spaces).
  if (command.argv.length === 1 && /[;&|`$]/.test(command.argv[0]!)) {
    return {
      status: "failed",
      reason: "invalid_argv",
      message: `allowlisted command ${commandId} looks like a shell string; use argv arrays only`
    };
  }
  return {
    status: "ok",
    command: {
      commandId: command.commandId,
      argv: [...command.argv]
    }
  };
}

export function listAllowlistedCommandIds(allowlist: VerificationAllowlist): string[] {
  return allowlist.commands.map((command) => command.commandId).sort();
}
