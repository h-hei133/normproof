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

The claim map is a compact JSON review artifact. Each claim has an id, text, required evidence names, provided evidence names, claim type, causal flag, and support status. Claims without required evidence or support remain `not_proven`.
