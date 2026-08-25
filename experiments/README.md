# Experiment evidence

This directory contains non-production evidence. `classification.json` is the
machine-readable authority for its five durable classes; run
`npm run experiments:verify` after adding, moving, or retiring evidence.

- **Active benchmarks** are TypeScript targets named by `experiment:*` package
  scripts. They measure candidates or preserve performance baselines.
- **Test oracles** are TypeScript corpora imported by automated tests but not
  named by a package benchmark script.
- **Browser fixtures** are `.html` pages and their `.js` sidecars.
- **Rejected candidates** belong under `rejected/`, never in production import
  graphs. Preserve the request or decision evidence with them.
- **Retired evidence** normally belongs under `frozen/` and may not be imported
  by live source, tests, tools, or package scripts. A frozen file that remains
  an immutable automated oracle is classified as a test oracle until retired.

`candidates/<request-id>/` is deliberately not a sixth evidence class. It is a
temporary capability-review workspace governed by the capability request
lifecycle. The verifier accepts only request-ID-shaped directories there and
does not report their contents as durable evidence. Approval moves behavior to
production; rejection must move retained evidence to `rejected/`.

Classification is based on actual use, not filename folklore. A TypeScript file
that is neither a runnable package benchmark nor imported by a test is rejected
as unclassified. A referenced file must exist. Browser and retired evidence use
their explicit path/extension fences.
