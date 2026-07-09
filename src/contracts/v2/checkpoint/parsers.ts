import { parseJsonContractText } from "../common.js";
import { validateCheckpointRecord } from "./validators.js";

export function parseCheckpointRecordText(text: string) {
  return validateCheckpointRecord(parseJsonContractText(text, "CheckpointRecord"));
}
