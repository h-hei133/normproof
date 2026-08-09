# Judging this repository

Runs the judge against this repository using its own norm pack,
`norm-packs/repository-engineering-v0`.

```bash
npm run sidecar:run -- \
  examples/repository-judge/judge-input.json \
  ./normproof-output \
  --evidence-manifest examples/repository-judge/evidence-manifest.json
```

Exit `0` means proven, `2` not proven, `1` could not judge. On a not-proven run,
`open-obligations-summary.json` names the unmet obligation and the evidence it still needs.

## The two files

`evidence-manifest.json` declares **what to collect** — files and bounded globs, resolved against a
workspace root. It names paths and never opens them; an adapter performs the collection.

`judge-input.json` names the run and selects the norm pack through `taskManifest.normProfile`. It
declares no `evidences`, because the manifest supplies them. Supplying both is refused.

## What this pack does and does not check

It checks that the repository's governing documents and layer inventories are present. That is the
presence layer, and it is as far as the current obligation format reaches.

It does **not** check the architectural rules this repository actually cares about — layer import
direction, directory file ceilings, naming discipline, or coverage requirements for durable
mutations. Those remain enforced by hand in `test/guard` and `test/structure.test.ts`. The reason is
recorded in `docs/product-direction/norm-language.md`: obligations cannot yet express predicates over
a file set's contents, thresholds, or joins between evidence sets.

This example exists to keep that gap measured rather than assumed.
