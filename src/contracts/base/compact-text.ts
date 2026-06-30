/** Maximum length for GateResult.description and GateResult.reason fields. */
export const COMPACT_TEXT_MAX = 500;

/** Maximum length for GateResult.source.detail field. */
export const COMPACT_SOURCE_DETAIL_MAX = 200;

const FORBIDDEN_SENTINELS: readonly string[] = [
  "RAW_DATASET_SENTINEL",
  "dataset rows should never be copied",
  "RAW_PAPER_BODY_SENTINEL",
  "RAW_SOURCE_SNIPPET_SENTINEL",
  "RAW_REVIEW_NOTE_SENTINEL",
  "Host final answer body should not prove this review",
  "RAW_COMMAND_OUTPUT_SENTINEL",
  "All tests passed",
  "Changes not staged for commit",
  "diff --git",
  "# NormProof Report",
  "# NormProof Software Benchmark",
  "terminalVerdictStatus",
  "normproof.context-bundle"
];

/**
 * Truncates a text field to the maximum length with a marker when truncated.
 * Checks for forbidden raw content sentinels on the ORIGINAL input before truncation,
 * so long text that contains a sentinel past the truncation point is still caught.
 * Returns the original text if it passes all checks, or a truncated/sanitized version.
 */
export function compactText(
  text: string,
  maxLength: number = COMPACT_TEXT_MAX,
  fieldName?: string
): string {
  // Check for forbidden sentinels on the ORIGINAL input before truncation.
  // This catches sentinels even when the text is longer than maxLength.
  const hasForbidden = FORBIDDEN_SENTINELS.some((sentinel) => text.includes(sentinel));
  if (hasForbidden) {
    return fieldName
      ? `[${fieldName} sanitized: forbidden content detected]`
      : "[sanitized: forbidden content detected]";
  }

  // Cap length
  if (text.length > maxLength) {
    return text.slice(0, maxLength) + "...[TRUNCATED]";
  }

  return text;
}
