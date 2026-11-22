import type { SidecarError } from "../../contracts/sidecar/sidecar-contracts.js";
import { diagnosticText, type JudgementDiagnostics } from "../../engine/artifacts/diagnostics.js";

type ProjectionFormat = "text" | "github";

function escapeData(text: string): string {
  return text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

function escapeProperty(text: string): string {
  return escapeData(text).replace(/:/g, "%3A").replace(/,/g, "%2C");
}

export function formatDiagnostics(
  format: ProjectionFormat,
  diagnostics: JudgementDiagnostics,
  errors: readonly SidecarError[] = []
): string {
  const { verdict, findings } = diagnostics;
  const lines = format === "text" || findings.length === 0 && errors.length === 0
    ? [`NormProof judgement: ${verdict ?? "unavailable"}`]
    : [];
  for (const { ruleId, severity, reason, paths, position } of findings) {
    const file = paths[0];
    if (format === "text") {
      const location = file === undefined ? "" : ` ${file}${position ? `:${position.line}:${position.column}` : ""}`;
      lines.push(`${severity} [${ruleId}]${location}: ${reason}`);
    } else {
      const properties = [`title=${escapeProperty(ruleId)}`];
      if (file !== undefined) {
        properties.push(`file=${escapeProperty(file)}`);
        if (position) properties.push(`line=${position.line}`, `col=${position.column}`);
      }
      lines.push(`::${severity} ${properties.join(",")}::${escapeData(reason)}`);
    }
  }
  for (const error of errors) {
    const code = diagnosticText(error.code, 80);
    const reason = `Could not judge (${code}). See sidecar-result.json for the invocation result.`;
    lines.push(format === "text" ? reason : `::error title=NormProof judgement::${escapeData(reason)}`);
  }
  return lines.join("\n");
}
