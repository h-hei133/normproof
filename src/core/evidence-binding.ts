import type { EvidenceRegistry, EvidenceRegistryItem } from "./evidence-registry.js";
import type { ProofGap, ProofGapKind } from "./proof-gaps.js";
import { matchesEvidenceId, mapEvidenceErrorToGap } from "./evidence-helpers.js";
import type {
  ProofInputCompiledObligation as CompiledObligation,
  ProofInputCompiledProofGap as CompiledProofGap,
  ProofInputVerificationCommandMatch as VerificationCommandMatch
} from "./proof/proof-inputs.js";

import type { EvidenceAuthority } from "../contracts/base/types.js";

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
};

const AUTHORITY_RANK: Record<EvidenceAuthority, number> = {
  A0: 0,
  A1: 1,
  A2: 2,
  A3: 3,
  A4: 4
};

function registryItemFor(registry: EvidenceRegistry, requiredEvidenceKind: string): EvidenceRegistryItem | undefined {
  return registry.items.find(
    (item) => matchesEvidenceId(item.id, requiredEvidenceKind)
  );
}

function hasSufficientAuthority(required: EvidenceAuthority, actual: EvidenceAuthority): boolean {
  return AUTHORITY_RANK[actual] <= AUTHORITY_RANK[required];
}

function requiredAuthorityForEvidence(
  obligation: CompiledObligation,
  _requiredEvidenceKind: string
): EvidenceAuthority {
  return obligation.requiredAuthority;
}

function proofGapForCompiled(
  obligation: CompiledObligation,
  requiredEvidenceKind: string
): CompiledProofGap | undefined {
  const proofGaps = obligation.proofGaps ?? (obligation.proofGap ? [obligation.proofGap] : []);

  return proofGaps.find((proofGap) => {
    if (proofGap.requiredEvidenceId !== undefined) {
      return proofGap.requiredEvidenceId === requiredEvidenceKind;
    }

    if (proofGap.requiredEvidenceIds !== undefined) {
      return proofGap.requiredEvidenceIds.includes(requiredEvidenceKind);
    }

    return false;
  });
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
  requiredEvidenceId: string,
  reason: string,
  kind: ProofGap["kind"],
  evidenceId?: string,
  declaredCommand?: string,
  claimId?: string
): ProofGap {
  return {
    obligationId,
    kind,
    reason,
    ...(claimId !== undefined ? { claimId } : {}),
    requiredEvidenceId,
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
        candidate.requiredEvidenceId === proofGap.requiredEvidenceId &&
        JSON.stringify(candidate.requiredEvidenceIds) === JSON.stringify(proofGap.requiredEvidenceIds) &&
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
    const mapped = mapEvidenceErrorToGap(requiredEvidenceKind, registryItem.error);
    const gap = toProofGap(obligation.id, requiredEvidenceKind, mapped.reason, mapped.kind, registryItem.id);
    addProofGapOnce(proofGaps, gap);

    return {
      obligationId: obligation.id,
      requiredEvidenceKind,
      evidenceId: registryItem.id,
      bindingStatus: "missing",
      requiredAuthority,
      proofGap: gap,
      reason: mapped.reason
    };
  }

  if (compiledProofGap) {
    const status = bindingStatusForProofGap(compiledProofGap);
    const gap = toProofGap(
      obligation.id,
      requiredEvidenceKind,
      compiledProofGap.reason,
      compiledProofGap.kind,
      registryItem?.present ? registryItem.id : undefined,
      undefined,
      compiledProofGap.claimId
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
    const targetProofGaps = obligation.proofGaps ?? (obligation.proofGap ? [obligation.proofGap] : []);

    const matchedProofGap = targetProofGaps.find((proofGap) =>
      proofGap.requiredEvidenceId === requiredEvidenceKind ||
      proofGap.requiredEvidenceIds?.includes(requiredEvidenceKind)
    );

    if (matchedProofGap) {
      const reason = obligation.reason;
      const gap = toProofGap(
        obligation.id,
        requiredEvidenceKind,
        reason,
        matchedProofGap.kind ?? "contradictory_evidence",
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
  verificationCommandMatch: VerificationCommandMatch | undefined,
  obligation: CompiledObligation
): void {
  if (!verificationCommandMatch?.commandBindings) return;

  const obligationId = obligation.id;
  const requiredAuthority = obligation.requiredAuthority;

  for (const commandBinding of verificationCommandMatch.commandBindings) {
    const registryItem =
      commandBinding.evidenceId !== undefined
        ? registry.items.find((item) => item.id === commandBinding.evidenceId)
        : undefined;
    const verificationRunsItem = registry.items.find((item) => item.id === "verification_runs");
    let authority: EvidenceAuthority | undefined = undefined;
    if (registryItem && registryItem.present) {
      authority = registryItem.authority;
    } else if (verificationRunsItem && verificationRunsItem.present) {
      authority = verificationRunsItem.authority;
    }
    const proofGap = commandBinding.proofGap
      ? toProofGap(
          obligationId,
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
      obligationId,
      requiredEvidenceKind: "verification_command",
      ...(commandBinding.evidenceId !== undefined ? { evidenceId: commandBinding.evidenceId } : {}),
      bindingStatus: commandBinding.bindingStatus,
      ...(authority ? { authority } : {}),
      requiredAuthority,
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

  const manifestVerifOb = obligations.find((o) => o.closureId === "manifest_verification_executed");
  if (manifestVerifOb) {
    addCommandBindings(bindings, proofGaps, registry, options.verificationCommandMatch, manifestVerifOb);
  }

  return {
    bindings,
    proofGaps
  };
}
