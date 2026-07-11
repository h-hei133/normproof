export type PacketProjectionOptions = {
  maxProjectionBytes?: number;
};

export type PacketProjectionOk = {
  status: "ok";
  packetType: "task" | "repair";
  packetId: string;
  packetHash: string;
  projection: string;
  projectionHash: string;
  projectionByteSize: number;
  proofEvidence: false;
  proofTruth: false;
};

export type PacketProjectionFailed = {
  status: "failed";
  reason:
    | "task_packet_invalid"
    | "repair_packet_invalid"
    | "projection_limit_invalid"
    | "projection_oversized";
  message: string;
  proofEvidence: false;
};

export type PacketProjectionResult = PacketProjectionOk | PacketProjectionFailed;

export type DeliveryOwnershipState = {
  runId: string;
  sessionId: string;
  /** Active handle token; convenience projection only — durable lease is authority. */
  leaseToken: string;
  childProcessId?: number;
};

export type DeliverySessionState = {
  runId: string;
  sessionId: string;
  manifestHash: string;
  ownedLease: DeliveryOwnershipState | null;
  childSettlementStarted: boolean;
  childInputAvailable: boolean;
};
