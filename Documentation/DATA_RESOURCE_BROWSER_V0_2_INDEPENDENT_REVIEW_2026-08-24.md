# Data resource browser v0.2 exact-artifact independent review

Status: **WITHHOLD — not verify-eligible, not an approval** · 2026-08-24

## Exact artifacts

The supplied SHA-256 identities match the current bytes exactly:

- Candidate `experiments/data-resource-browser-candidate.ts`: `2168EAD41E1693BA6E4AB995ADD201705AD222159F5C7A28E1A6111EE3F76DF7`
- Focused test `tests/data-resource-browser-candidate.test.ts`: `A32583550D034BF799F38D5875BBC00202C615CABE37C97A79738F7909CD4776`
- Retained raw evidence `experiments/data-resource-browser-benchmark-evidence.json`: `8ABB86DB3E2CB15327049D965C30F3868EC6957B8D22956DF128A8511991B7E4`

No reviewed candidate, test, benchmark, or retained-evidence byte was changed during this review.

## Correctness and lifecycle rerun

The exact focused suite passes 6/6. It covers deterministic indexed windows, stable Copy ID, explicit-only Find Usages, schema/type picker fences, malformed and duplicate inputs, missing schemas and usage targets, caller-alias separation, frozen accessor rejection without invocation, foreign owners, idempotent destroy, lifecycle observation, and rejection by every borrowed operation after destruction. A targeted strict TypeScript check of the candidate and benchmark worker also passes.

No correctness or ownership defect requiring a byte change was found in this review.

## Retained evidence audit

The retained arrays contain 30 samples for each operation and the recorded summaries recompute exactly under the benchmark's declared nearest-rank selector `ceil(n × q) - 1`:

| Metric | P50 | P95 | P99 | Max | Gate |
|---|---:|---:|---:|---:|---:|
| Compile | 589.0083 | 689.6572 | 756.4302 | 756.4302 | P95 ≤ 750 |
| Browser | 0.1091 | 0.1692 | 0.1872 | 0.1872 | P95 ≤ 12 |
| Picker | 11.2637 | 15.8544 | 28.3145 | 28.3145 | P95 ≤ 25 |

For 30 samples, P95 is the second-largest observation and P99 is the maximum. The compile and picker maxima in the retained run therefore do not violate a contract explicitly written as a P95 gate. They do show that the retained pass has only one-excursion tolerance: a second over-budget sample changes P95 from pass to fail. Thirty samples are adequate to execute the stated deterministic gate, but they provide weak tail confidence and no durable performance headroom by themselves.

## Independent exact-artifact benchmark

The unchanged orchestrator was rerun with 30 fresh Node processes, the exact 100,000-resource/100,000-usage corpus, the specified 256-resource warm-up, and explicit collection before each timed compile. It exited nonzero as designed:

| Metric | P50 | P95 | P99 | Max | Result |
|---|---:|---:|---:|---:|---|
| Compile | 600.4452 | **777.2596** | 802.7305 | 802.7305 | **FAIL** (P95 > 750) |
| Browser | 0.1103 | 0.2033 | 0.2182 | 0.2182 | PASS |
| Picker | 11.5201 | 15.7038 | 16.2705 | 16.2705 | PASS |

The compile run contains two over-budget samples, 777.2596 ms and 802.7305 ms. Because nearest-rank P95 over 30 samples selects the second largest value, this is a direct contract failure, not an argument about whether max should be gated. The retained evidence is internally valid, but its performance conclusion is not independently reproducible with the exact candidate and declared method.

## Verdict

**WITHHOLD.** Candidate v0.2 is correctness- and lifecycle-reviewable, and the retained raw evidence is authentic and arithmetically sound. It is not verify-eligible because a fresh exact-method run fails the unchanged compile P95 requirement. Do not approve, publish, adopt, replace the retained raw evidence, relax the budget, or hide the two excursions. Establish repeatable compile headroom through another isolated candidate revision and bind that revision to fresh raw evidence and independent review.
