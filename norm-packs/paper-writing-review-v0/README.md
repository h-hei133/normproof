# Paper Writing Review Norm Pack v0

This norm pack is review-only. It checks whether a paper writing completion claim is backed by explicit evidence pointers and compact review metadata.

It does not write papers, perform external literature search, verify novelty against the outside world, judge scientific truth, judge writing quality, or decide acceptance.

Required evidence pointers:

- `paper_draft`
- `claim_map`
- `citation_map`
- `source_snippets`
- `limitations_section`
- `novelty_statement`
- `review_notes`

The `claim_map` uses the generic compact claim map contract, version `1`. Claims use compact `id`, `text`, `claimType`, `domain`, `requiredEvidenceIds`, `providedEvidenceIds`, and `supportStatus` fields. Optional metadata may include `citationIds`, `artifactIds`, `riskTags`, and `limitationRequired`. The `citation_map` uses the compact citation map contract, version `1`.

Claim text is not proof. Final answer text is not proof. Paper draft text is not proof. Citation lists alone do not prove claim support. Novelty statements alone do not prove novelty. Paper claim support must bind concrete evidence such as `source_snippets` or `review_notes`; citation, draft, final-answer, and novelty-statement metadata cannot replace that proof.

Citation binding is limited to compact citation ids connected to claim ids in `citation_map`; the pack does not verify whether citations are externally real. Novelty review is limited to explicit support evidence or a limitation marker; missing support remains `not_proven`. The closure behavior is split: `claim_evidence_map_present` checks binding presence and concrete support evidence, while `unsupported_claims_marked_not_proven` ensures explicitly unsupported claims remain not proven.

Raw paper body, report body, command output, diff content, host final answer body, context bundle body, and raw dataset content must not be copied into `claim_map`, `sidecar-result.json`, or `context-bundle.json`.
