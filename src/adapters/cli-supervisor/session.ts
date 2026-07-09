export type SessionStatus =
  | "created"
  | "attached"
  | "exiting"
  | "exited"
  | "failed";

export type SessionCheckpointRef = {
  id: string;
  createdAt: string;
  /** Stored on disk under the run layout; still not proof truth. */
  stored: boolean;
  recordPath?: string;
  /** @deprecated placeholder-only session markers from earlier shells */
  placeholderOnly?: boolean;
};

export type SupervisorSession = {
  sessionId: string;
  runId: string;
  agentCommand: string[];
  status: SessionStatus;
  checkpointCount: number;
  lastCheckpoint: SessionCheckpointRef | null;
  lastControlMessage: string | null;
  lastError: string | null;
  agentExitCode: number | null;
  proofArtifactsWritten: false;
  workspaceRoot: string | null;
  runRoot: string | null;
};

export type CreateSessionInput = {
  sessionId?: string;
  runId?: string;
  agentCommand: string[];
  workspaceRoot?: string;
  runRoot?: string;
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
    proofArtifactsWritten: false,
    workspaceRoot: input.workspaceRoot ?? null,
    runRoot: input.runRoot ?? null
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

export function recordStoredCheckpoint(
  session: SupervisorSession,
  input: {
    id: string;
    createdAt: string;
    recordPath: string;
  }
): SupervisorSession {
  const nextCount = session.checkpointCount + 1;
  return {
    ...session,
    checkpointCount: nextCount,
    lastCheckpoint: {
      id: input.id,
      createdAt: input.createdAt,
      stored: true,
      recordPath: input.recordPath
    },
    lastControlMessage: `checkpoint ${input.id} stored`
  };
}
