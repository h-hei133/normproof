export type SessionStatus =
  | "created"
  | "attached"
  | "exiting"
  | "exited"
  | "failed";

export type PlaceholderCheckpoint = {
  id: string;
  createdAt: string;
  /** Session-level placeholder only; not proof truth and not a stored checkpoint record. */
  placeholderOnly: true;
};

export type SupervisorSession = {
  sessionId: string;
  runId: string;
  agentCommand: string[];
  status: SessionStatus;
  checkpointCount: number;
  lastCheckpoint: PlaceholderCheckpoint | null;
  lastControlMessage: string | null;
  lastError: string | null;
  agentExitCode: number | null;
  proofArtifactsWritten: false;
};

export type CreateSessionInput = {
  sessionId?: string;
  runId?: string;
  agentCommand: string[];
};

function compactId(prefix: string): string {
  const stamp = Date.now().toString(36);
  return `${prefix}_${stamp}`;
}

export function createSession(input: CreateSessionInput): SupervisorSession {
  if (!Array.isArray(input.agentCommand) || input.agentCommand.length === 0) {
    throw new Error("agentCommand must be a non-empty string array");
  }
  return {
    sessionId: input.sessionId ?? compactId("session"),
    runId: input.runId ?? compactId("run"),
    agentCommand: [...input.agentCommand],
    status: "created",
    checkpointCount: 0,
    lastCheckpoint: null,
    lastControlMessage: null,
    lastError: null,
    agentExitCode: null,
    proofArtifactsWritten: false
  };
}

export function markAttached(session: SupervisorSession): SupervisorSession {
  return {
    ...session,
    status: "attached",
    lastError: null
  };
}

export function markLaunchFailed(session: SupervisorSession, error: string): SupervisorSession {
  return {
    ...session,
    status: "failed",
    lastError: error
  };
}

export function markAgentExited(session: SupervisorSession, exitCode: number | null): SupervisorSession {
  return {
    ...session,
    status: "exited",
    agentExitCode: exitCode
  };
}

export function markExiting(session: SupervisorSession): SupervisorSession {
  return {
    ...session,
    status: "exiting"
  };
}

export function recordControlMessage(session: SupervisorSession, message: string): SupervisorSession {
  return {
    ...session,
    lastControlMessage: message
  };
}

export function recordPlaceholderCheckpoint(
  session: SupervisorSession,
  createdAt = new Date().toISOString()
): SupervisorSession {
  const nextCount = session.checkpointCount + 1;
  return {
    ...session,
    checkpointCount: nextCount,
    lastCheckpoint: {
      id: `ckpt_placeholder_${nextCount}`,
      createdAt,
      placeholderOnly: true
    },
    lastControlMessage: `checkpoint ${nextCount} recorded as session placeholder only`
  };
}
