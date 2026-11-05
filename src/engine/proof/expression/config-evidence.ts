import type { EvidenceContentReader, EvidencePointer } from "../../../contracts/base/types.js";
import { collectionFailure, parseCanonicalRecords, type CanonicalCollection } from "../../../contracts/proof/canonical-records.js";
import { canonicalJsonText, sha256CanonicalValue } from "../../../utils/canonical-json.js";

/** Bind only validated collector output, with no body or authority object added to RunInputs. */
export function configEvidence(collection: CanonicalCollection): { pointer: EvidencePointer; reader: EvidenceContentReader } {
  let admitted = collection.status === "collected" ? parseCanonicalRecords(collection.value) : collection;
  if (admitted.status === "collected" && admitted.value.records.some(record => record.authority !== "A0")) {
    admitted = collectionFailure("invalid", "config_collector_authority_invalid");
  }
  const content = admitted.status === "collected" ? canonicalJsonText(admitted.value) : null;
  const error = admitted.status === "collected" ? undefined : `${admitted.status}: ${admitted.reason}`;
  const pointer: EvidencePointer = Object.freeze({
    id: "config_records", path: "config-records.json", present: content !== null,
    byteSize: content === null ? 0 : Buffer.byteLength(content), contentLoaded: false,
    ...(admitted.status === "collected" ? { hash: sha256CanonicalValue(admitted.value) } : { error })
  });
  const reader: EvidenceContentReader = async candidate => {
    if (canonicalJsonText(candidate) !== canonicalJsonText(pointer)) return { content: null, error: "stale: config evidence pointer mismatch" };
    return content === null ? { content: null, error } : { content };
  };
  return { pointer, reader };
}
