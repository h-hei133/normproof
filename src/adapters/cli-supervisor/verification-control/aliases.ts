import type { VerificationAllowlist } from "../../../runtime/verification/command-allowlist.js";

export type VerificationCommandAlias = {
  alias: number;
  commandId: string;
};

export function buildVerificationAliases(
  allowlist: VerificationAllowlist | null | undefined
): VerificationCommandAlias[] {
  return (allowlist?.commands ?? []).map(({ commandId }, index) => ({
    alias: index + 1,
    commandId
  }));
}

export function formatVerificationAliases(aliases: VerificationCommandAlias[]): string {
  return aliases.map(({ alias, commandId }) => `${alias}=${commandId}`).join(",");
}

export function resolveVerificationAlias(
  input: string,
  aliases: VerificationCommandAlias[]
):
  | { status: "ok"; commandId: string }
  | { status: "failed"; reason: "unknown_command_alias"; message: string } {
  if (!/^\d+$/.test(input)) return { status: "ok", commandId: input };
  const matched = aliases.find(({ alias }) => String(alias) === input);
  if (matched) return { status: "ok", commandId: matched.commandId };
  return {
    status: "failed",
    reason: "unknown_command_alias",
    message: `unknown_command_alias=${input}`
  };
}
