export type AgentInputClass = {
  kind: "agent";
  text: string;
};

export type ControlInputClass = {
  kind: "control";
  command: string;
  args: string[];
  raw: string;
};

export type ClassifiedInput = AgentInputClass | ControlInputClass;

/**
 * Classify one user input line.
 * Lines that start with `/np` are NormProof control commands and must not be
 * forwarded to the agent process.
 */
export function classifyInputLine(line: string): ClassifiedInput {
  const withoutEol = line.replace(/\r?\n$/, "");
  if (withoutEol.startsWith("/np")) {
    const parts = withoutEol.trim().split(/\s+/).filter((part) => part.length > 0);
    const command = parts[0] ?? "/np";
    return {
      kind: "control",
      command,
      args: parts.slice(1),
      raw: withoutEol
    };
  }
  return {
    kind: "agent",
    text: line
  };
}

export function isControlCommand(line: string): boolean {
  return classifyInputLine(line).kind === "control";
}
