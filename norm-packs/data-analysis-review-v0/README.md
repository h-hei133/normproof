# Data Analysis Review Norm Pack v0

This norm pack is review-only. It checks whether a data analysis completion claim is backed by explicit evidence pointers and compact review artifacts.

It does not perform data analysis, calculate new results, generate conclusions, or use model opinion as proof.

Required evidence pointers:

- `dataset_pointer`
- `data_dictionary`
- `missing_value_policy`
- `analysis_steps`
- `claim_map`
- `analysis_report`
- `calculation_artifact`
- `chart_artifact`
- `notebook_status`

`dataset_pointer` is a pointer to input data. NormProof must not load raw dataset content by default and must not copy raw dataset content into `sidecar-result.json` or `context-bundle.json`.

The claim map uses the generic compact claim map contract. Each claim has `id`, compact `text`, `claimType`, `domain`, `requiredEvidenceIds`, `providedEvidenceIds`, and `supportStatus`; optional metadata may include `causal`, citation ids, artifact ids, risk tags, or limitation flags.

Claim text is not proof, and `supportStatus` is not proof without the required evidence ids. Claims without required evidence or support remain `not_proven`. Raw dataset content, report bodies, command output, diff content, and host final answer bodies must stay out of the claim map and compact artifacts.
