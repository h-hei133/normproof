import type { CompiledObligation, CompiledProofGap, VerificationCommandMatch } from "../engine/compiled-obligations.js";
import type { EvidenceKind, EvidenceRegistry, EvidenceRegistryItem } from "./evidence-registry.js";
import type { ProofGap, ProofGapKind } from "./proof-gaps.js";
import type { TaskManifest } from "../manifest/task-manifest.js";
import { isPathAllowed } from "../utils/wildcard-matcher.js";
import type { EvidenceAuthority } from "../contracts/types.js";

export type EvidenceBindingStatus =
  | "bound"
  | "missing"
  | "mismatched"
  | "failed"
  | "untrusted"
  | "not_required";

export type EvidenceBindingRecord = {
  obligationId: string;
  requiredEvidenceKind: string;
  evidenceId?: string;
  bindingStatus: EvidenceBindingStatus;
  authority?: EvidenceAuthority;
  requiredAuthority: EvidenceAuthority;
  proofGap?: ProofGap;
  reason: string;
  declaredCommand?: string;
  matchedCommand?: string;
};

export type EvidenceBindingResult = {
  bindings: EvidenceBindingRecord[];
  proofGaps: ProofGap[];
};

export type EvidenceBindingOptions = {
  verificationCommandMatch?: VerificationCommandMatch;
  taskManifest?: TaskManifest;
};

const AUTHORITY_RANK: Record<EvidenceAuthority, number> = {
  A0: 0,
  A1: 1,
  A2: 2,
  A3: 3,
  A4: 4
};

const REQUIRED_KIND_TO_REGISTRY_KIND: Record<string, EvidenceKind> = {
  final_answer: "host_final_answer",
  package_scripts: "package_scripts",
  verification_command: "verification_command",
  verification_output: "verification_output",
  verification_exit_code: "verification_exit_code",
  changed_files: "changed_files",
  git_status: "git_status",
  git_diff: "git_diff",
  git_status_before: "git_status_before",
  git_status_after: "git_status_after",
  git_diff_before: "git_diff_before",
  git_diff_after: "git_diff_after"
};

function registryItemFor(registry: EvidenceRegistry, requiredEvidenceKind: string): EvidenceRegistryItem | undefined {
  const registryKind = REQUIRED_KIND_TO_REGISTRY_KIND[requiredEvidenceKind];

  return registry.items.find(
    (item) => item.id === requiredEvidenceKind || (registryKind !== undefined && item.kind === registryKind)
  );
}

function hasSufficientAuthority(required: EvidenceAuthority, actual: EvidenceAuthority): boolean {
  return AUTHORITY_RANK[actual] <= AUTHORITY_RANK[required];
}

function requiredAuthorityForEvidence(
  obligation: CompiledObligation,
  requiredEvidenceKind: string
): EvidenceAuthority {
  return requiredEvidenceKind === "final_answer" ? "A4" : obligation.requiredAuthority;
}

function proofGapForCompiled(
  obligation: CompiledObligation,
  requiredEvidenceKind: string
): CompiledProofGap | undefined {
  const proofGap = obligation.proofGap;
  if (!proofGap) return undefined;

  if (
    (proofGap.kind === "missing_verification_command" ||
      proofGap.kind === "declared_command_not_executed" ||
      proofGap.kind === "captured_command_mismatch") &&
    requiredEvidenceKind === "verification_command"
  ) {
    return proofGap;
  }

  if (proofGap.kind === "missing_verification_output" && requiredEvidenceKind === "verification_output") {
    return proofGap;
  }

  if (
    (proofGap.kind === "missing_verification_exit_code" || proofGap.kind === "verification_failed") &&
    requiredEvidenceKind === "verification_exit_code"
  ) {
    return proofGap;
  }

  if (
    (proofGap.kind === "mutation_not_accounted" ||
      proofGap.kind === "missing_evidence" ||
      proofGap.kind === "unauthorized_mutation") &&
    requiredEvidenceKind === "changed_files"
  ) {
    return proofGap;
  }

  if (proofGap.kind === "insufficient_final_answer_claim" && requiredEvidenceKind === "final_answer") {
    return proofGap;
  }

  if (proofGap.kind === "unexpected_mutation" && requiredEvidenceKind.startsWith("git_")) {
    return proofGap;
  }

  return undefined;
}

function bindingStatusForProofGap(proofGap: CompiledProofGap): EvidenceBindingStatus {
  if (proofGap.kind === "captured_command_mismatch") return "mismatched";
  if (
    proofGap.kind === "verification_failed" ||
    proofGap.kind === "unexpected_mutation" ||
    proofGap.kind === "unauthorized_mutation"
  )
    return "failed";
  return "missing";
}

function toProofGap(
  obligationId: string,
  requiredEvidenceKind: string,
  reason: string,
  kind: ProofGap["kind"],
  evidenceId?: string,
  declaredCommand?: string
): ProofGap {
  return {
    obligationId,
    kind,
    reason,
    requiredEvidenceKind,
    ...(evidenceId !== undefined ? { evidenceId } : {}),
    ...(declaredCommand !== undefined ? { declaredCommand } : {})
  };
}

function addProofGapOnce(proofGaps: ProofGap[], proofGap: ProofGap): void {
  if (
    proofGaps.some(
      (candidate) =>
        candidate.obligationId === proofGap.obligationId &&
        candidate.kind === proofGap.kind &&
        candidate.requiredEvidenceKind === proofGap.requiredEvidenceKind &&
        candidate.evidenceId === proofGap.evidenceId &&
        candidate.declaredCommand === proofGap.declaredCommand
    )
  ) {
    return;
  }

  proofGaps.push(proofGap);
}

function bindRequiredEvidence(
  obligation: CompiledObligation,
  requiredEvidenceKind: string,
  registry: EvidenceRegistry,
  proofGaps: ProofGap[]
): EvidenceBindingRecord {
  const registryItem = registryItemFor(registry, requiredEvidenceKind);
  const compiledProofGap = proofGapForCompiled(obligation, requiredEvidenceKind);
  const requiredAuthority = requiredAuthorityForEvidence(obligation, requiredEvidenceKind);

  if (registryItem?.error) {
    const err = registryItem.error;
    let kind: ProofGapKind = "missing_evidence";
    let reason = `Required evidence ${requiredEvidenceKind} failed: ${err}`;

    if (err === "missing") {
      kind = "missing_file";
      reason = `Required evidence file ${requiredEvidenceKind} is missing.`;
    } else if (err === "oversized") {
      kind = "oversized_file";
      reason = `Required evidence file ${requiredEvidenceKind} is oversized.`;
    } else if (err.includes("Access denied")) {
      kind = "unreadable_file";
      reason = `Access denied to evidence file ${requiredEvidenceKind}: ${err}`;
    } else if (err.includes("invalid") || err === "invalid") {
      kind = "invalid_content";
      reason = `Required evidence file ${requiredEvidenceKind} contains invalid content.`;
    } else {
      kind = "unreadable_file";
      reason = `Failed to read evidence file ${requiredEvidenceKind}: ${err}`;
    }

    const gap = toProofGap(obligation.id, requiredEvidenceKind, reason, kind, registryItem.id);
    addProofGapOnce(proofGaps, gap);

    return {
      obligationId: obligation.id,
      requiredEvidenceKind,
      evidenceId: registryItem.id,
      bindingStatus: "missing",
      requiredAuthority,
      proofGap: gap,
      reason
    };
  }

  if (compiledProofGap) {
    const status = bindingStatusForProofGap(compiledProofGap);
    const gap = toProofGap(
      obligation.id,
      requiredEvidenceKind,
      compiledProofGap.reason,
      compiledProofGap.kind,
      registryItem?.present ? registryItem.id : undefined
    );

    addProofGapOnce(proofGaps, gap);

    return {
      obligationId: obligation.id,
      requiredEvidenceKind,
      ...(registryItem?.present ? { evidenceId: registryItem.id, authority: registryItem.authority } : {}),
      bindingStatus: status,
      requiredAuthority,
      proofGap: gap,
      reason: compiledProofGap.reason
    };
  }

  if (!registryItem?.present) {
    const reason = `Required evidence ${requiredEvidenceKind} is not present in the evidence registry.`;
    const gap = toProofGap(obligation.id, requiredEvidenceKind, reason, "missing_evidence");

    addProofGapOnce(proofGaps, gap);

    return {
      obligationId: obligation.id,
      requiredEvidenceKind,
      bindingStatus: "missing",
      requiredAuthority,
      proofGap: gap,
      reason
    };
  }

  if (!hasSufficientAuthority(requiredAuthority, registryItem.authority)) {
    const reason = `Required ${requiredAuthority} evidence for ${requiredEvidenceKind} but received ${registryItem.authority}.`;
    const gap = toProofGap(
      obligation.id,
      requiredEvidenceKind,
      reason,
      "untrusted_evidence",
      registryItem.id
    );

    addProofGapOnce(proofGaps, gap);

    return {
      obligationId: obligation.id,
      requiredEvidenceKind,
      evidenceId: registryItem.id,
      bindingStatus: "untrusted",
      authority: registryItem.authority,
      requiredAuthority,
      proofGap: gap,
      reason
    };
  }

  if (obligation.status === "failed") {
    const reason = obligation.reason;
    const gap = toProofGap(
      obligation.id,
      requiredEvidenceKind,
      reason,
      obligation.id === "verification_passed_if_required" ? "verification_failed" : "contradictory_evidence",
      registryItem.id
    );

    addProofGapOnce(proofGaps, gap);

    return {
      obligationId: obligation.id,
      requiredEvidenceKind,
      evidenceId: registryItem.id,
      bindingStatus: "failed",
      authority: registryItem.authority,
      requiredAuthority,
      proofGap: gap,
      reason
    };
  }

  return {
    obligationId: obligation.id,
    requiredEvidenceKind,
    evidenceId: registryItem.id,
    bindingStatus: "bound",
    authority: registryItem.authority,
    requiredAuthority,
    reason: `Bound ${requiredEvidenceKind} to ${registryItem.id}.`
  };
}

function addCommandBindings(
  bindings: EvidenceBindingRecord[],
  proofGaps: ProofGap[],
  registry: EvidenceRegistry,
  verificationCommandMatch: VerificationCommandMatch | undefined
): void {
  if (!verificationCommandMatch?.commandBindings) return;

  for (const commandBinding of verificationCommandMatch.commandBindings) {
    const registryItem =
      commandBinding.evidenceId !== undefined
        ? registry.items.find((item) => item.id === commandBinding.evidenceId)
        : undefined;
    const verificationRunsItem = registry.items.find((item) => item.id === "verification_runs");
    const authority = registryItem?.authority ??
      (verificationRunsItem?.present ? "A0" : undefined) ??
      (commandBinding.evidenceId?.startsWith("verification_run_") ? "A0" : undefined);
    const proofGap = commandBinding.proofGap
      ? toProofGap(
          "manifest_verification_executed_when_manifest_declares_commands",
          "verification_command",
          commandBinding.proofGap.reason,
          commandBinding.proofGap.kind,
          commandBinding.evidenceId,
          commandBinding.declaredCommand
        )
      : undefined;

    if (proofGap) {
      addProofGapOnce(proofGaps, proofGap);
    }

    bindings.push({
      obligationId: "manifest_verification_executed_when_manifest_declares_commands",
      requiredEvidenceKind: "verification_command",
      ...(commandBinding.evidenceId !== undefined ? { evidenceId: commandBinding.evidenceId } : {}),
      bindingStatus: commandBinding.bindingStatus,
      ...(authority ? { authority } : {}),
      requiredAuthority: "A0",
      ...(proofGap ? { proofGap } : {}),
      reason: commandBinding.reason,
      declaredCommand: commandBinding.declaredCommand,
      ...(commandBinding.normalizedCapturedCommand !== undefined
        ? { matchedCommand: commandBinding.normalizedCapturedCommand }
        : {})
    });
  }
}

export function bindEvidenceToCompiledObligations(
  obligations: CompiledObligation[],
  registry: EvidenceRegistry,
  options: EvidenceBindingOptions = {}
): EvidenceBindingResult {
  const bindings: EvidenceBindingRecord[] = [];
  const proofGaps: ProofGap[] = [];

  for (const obligation of obligations) {
    for (const requiredEvidenceKind of obligation.requiredEvidence) {
      bindings.push(bindRequiredEvidence(obligation, requiredEvidenceKind, registry, proofGaps));
    }
  }

  addCommandBindings(bindings, proofGaps, registry, options.verificationCommandMatch);


  return {
    bindings,
    proofGaps
  };
}
