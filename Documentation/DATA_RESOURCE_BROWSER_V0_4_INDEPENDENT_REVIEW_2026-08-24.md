# Data resource browser v0.4 exact-artifact independent review

Status: **VERIFY-ELIGIBLE — not approved or published** · 2026-08-24

## Exact binding

The reviewed SHA-256 identities match the supplied values and the retained evidence names the exact candidate and test identities:

- Candidate: `663E856630CB1091C42778D3103E41297B2AB4DD552631DB0527F269FCC3C6D6`
- Tests: `C2C9CBEC5938C3D6416602551F8AE908BC0C144A8948EF4689820541347BDB00`
- Three-series evidence: `BEC881161A6984517E86E9735755F412A23C1762988DE2E35C0E7F8A8CDC4AAC`

The evidence binds the first two hashes directly, declares the exact 100,000-resource/100,000-usage corpus and unchanged budgets, and retains all 90 samples per operation across three process-isolated series. Its raw arrays recompute to the recorded summaries. Formatting changed the byte identities, but the evidence is bound to the formatted identities rather than a prior revision.

No candidate, test, benchmark, or retained-evidence byte was changed during this review.

## Correctness and lifecycle

The exact suite passes 8/8, including the prior missing hostile case. `denseArrayLength` obtains the frozen array's own data `length`; `denseArrayValue` obtains each numeric element through its own data descriptor. Compilation and all nested filter arrays therefore reject holes, inherited indices, and accessor-backed indices without invoking an accessor. Record and query fields retain the same descriptor defense.

The optimizations retain independent frozen resource and usage copies, exact schema existence fencing, explicit usage targets, deterministic type/ID and usage ordering, stable immutable singleton-usage cache views, unexposed internal entry objects, foreign-owner rejection, idempotent destruction, and clearing of every retained index. The lazy singleton cache mutates only private derived state and has a stable externally observable result. A targeted strict TypeScript check passes.

## Independent performance

A fresh fourth 30-process series used the unchanged benchmark, exact corpus, explicit warm-up, and collection policy:

| Metric | P50 | P95 | P99/max | Budget | Result |
|---|---:|---:|---:|---:|---|
| Compile | 471.6763 | 590.7109 | 628.1169 | P95 ≤ 750 | PASS |
| Browser | 0.1201 | 0.1351 | 0.1439 | P95 ≤ 12 | PASS |
| Picker | 11.2944 | 13.0634 | 13.1511 | P95 ≤ 25 | PASS |

This independently reproduces the three retained passing series and leaves 159.2891 ms of compile P95 headroom. No fresh operation exceeded its P95 budget.

## Verdict

**VERIFY-ELIGIBLE.** The exact v0.4 candidate may proceed to the governed verification stage. This verdict is not approval, publication, production adoption, catalog authority, or permission to skip a durable capability request, exact contract binding, candidate gates, independent approval, and explicit Project adoption. The existing candidate specification still presents an older version label and earlier illustrative metrics; that lifecycle documentation must be rebound accurately before any approval claim, without changing or retroactively relabeling this review.
