import { validateCheckpointRecord } from "./validators.js";

export function parseCheckpointRecordText(text: string) {
  return validateCheckpointRecord(JSON.parse(text));
}
