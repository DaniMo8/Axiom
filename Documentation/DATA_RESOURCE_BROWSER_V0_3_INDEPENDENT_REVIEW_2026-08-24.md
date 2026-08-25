# Data resource browser v0.3 exact-artifact independent review

Status: **WITHHOLD — not verify-eligible, not an approval** · 2026-08-24

## Exact artifacts

The supplied SHA-256 identities match the reviewed bytes:

- Candidate: `135E0785E76720910632EFE61D2A67DEF350CBA692B8AA0E834DDF91BF98F124`
- Focused tests: `1534763BE5D7F3ACA6BEBA9C56767C0B11FB89D4C66EF4EA4A63CF2F2F2A7925`
- Two-series raw evidence: `96AAD890D572E0C089D03845E72A5F12326435716072D2D0F0319FC79AA15069`

No candidate, test, benchmark, or retained-evidence byte was changed by this review.

## Optimization and ownership inspection

The v0.3 changes preserve exact resource copying, schema existence checks, typed identity, explicit usage targets, deterministic resource/usage ordering, independently frozen resource and usage values, and complete index clearing on idempotent destroy. ASCII-only normalization is semantically equivalent to the prior normalization for ASCII input and retains full NFKC normalization whenever non-ASCII input is present. Internal entry objects are not frozen, but no caller alias or returned projection exposes them. The singleton-usage optimization initially stores one owned frozen usage and lazily replaces it with a frozen one-element array; repeated calls return the stable cached array, and destroy clears it. This derived internal cache mutation does not change authored authority or observable ordering.

The exact focused suite and targeted strict TypeScript check pass. All seven tests pass, including stable singleton cache identity, caller-alias separation, record/query accessor rejection, schema and usage fences, foreign-owner rejection, and destroyed-owner behavior.

## Hostile container-accessor defect

The record-level accessor defense is incomplete for container arrays. `resources`, `usages`, and nested filter arrays are required to be frozen, but numeric elements are consumed through iteration without checking that each index is an own data property. A frozen array may legally expose an accessor at index `0`.

Fresh hostile probes showed:

- a frozen `resources` array index getter executed once during compilation;
- a frozen `resourceTypes` filter index getter executed once during a browser query.

This contradicts the broad candidate claim that caller accessors are never invoked/reject safely and leaves side effects possible before validation. The seven-test corpus checks accessors on resource and query records, not on their container elements. Equivalent exposure exists for usage and other filter arrays through the same iteration pattern. This is a correctness-boundary defect in the exact artifact, independent of performance.

## Evidence and independent performance

Both retained 30-process series are internally consistent: their raw arrays recompute to every recorded nearest-rank P50/P95/P99/max value. Their compile P95 values are 525.7373 ms and 573.4297 ms, below both the 750 ms contract and the 600 ms margin target.

A fresh third 30-process series used the unchanged orchestrator and exact 100,000-resource/100,000-usage corpus:

| Metric | P50 | P95 | P99/max | Result |
|---|---:|---:|---:|---|
| Compile | 538.9381 | **811.4496** | 812.4144 | **FAIL**, budget 750 |
| Browser | 0.1198 | 0.1634 | 0.2077 | PASS, budget 12 |
| Picker | 12.7168 | 20.5364 | 20.7087 | PASS, budget 25 |

The compile series contains three over-budget observations: 754.5390, 811.4496, and 812.4144 ms. With 30 samples the nearest-rank P95 is the second-largest observation, so 811.4496 ms is a direct gate failure. The retained two-series evidence is authentic, but it does not establish reproducibility under a fresh exact-method review.

## Verdict

**WITHHOLD.** V0.3 is not verify-eligible for two independent reasons: frozen container accessors execute before safe rejection, and the fresh exact-method compile P95 fails the unchanged budget. Do not approve, publish, adopt, alter lifecycle state, overwrite the retained series, or reinterpret the failed percentile. A new isolated candidate must data-descriptor-check consumed container elements without invoking them, retain performance headroom under fresh review, add hostile container tests, and bind new exact hashes and raw evidence.
