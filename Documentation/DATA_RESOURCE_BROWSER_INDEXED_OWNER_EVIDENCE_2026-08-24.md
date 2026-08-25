# Data resource browser indexed-owner evidence

Status: **CANDIDATE GATE PASS — independent approval still required** · 2026-08-24

## Profile and redesign

The earlier owner performed every query as a full 100,000-entry scan, copied already-owned immutable rows again, used locale-aware normalization during compilation, and retained only one general sorted projection. Bounded profiling showed the browser and typed-picker scans dominated query time, while descriptor-safe validation, normalization, copying, usage construction, sorting, and index construction jointly dominated creation.

The replacement keeps the correctness boundary and introduces one authentic validate-once owner. Creation descriptor-checks every consumed field without invoking accessors, copies exact values into independently frozen resources and usages, then constructs immutable general, resource-type, and schema projections. Empty unfiltered browsing is an exact-count bounded slice. Typed picking begins from the narrowest authentic schema or type projection, then applies identity, type, schema, and substring fences. Search remains normalized substring matching; no inferred reference or name-based identity was introduced. Owned immutable rows can be shared in result windows without retaining a caller alias.

Ownership is explicit: compile creates the owner, query/copy/find-usages borrow it, and destroy clears every retained index. The facade has no accessors. A separate lifecycle query reports destruction. Hostile tests cover frozen accessors, caller-alias separation, foreign owners, repeated destruction, and every operation after destruction.

## Gate results

- Focused correctness and hostile lifecycle suite: 6/6 pass.
- Strict experiment typecheck: pass.
- Governance: pass; candidate remains outside production.
- 30 fresh-process benchmark: pass.

| Operation | P50 | P95 | P99 | Max | P95 budget |
|---|---:|---:|---:|---:|---:|
| Create 100k resources + 100k usages | 589.0083 ms | 689.6572 ms | 756.4302 ms | 756.4302 ms | 750 ms |
| Browser, exact total + 100 rows | 0.1091 ms | 0.1692 ms | 0.1872 ms | 0.1872 ms | 12 ms |
| Typed picker, exact total + 100 rows | 11.2637 ms | 15.8544 ms | 28.3145 ms | 28.3145 ms | 25 ms |

The raw 30-sample arrays are retained in `experiments/data-resource-browser-benchmark-evidence.json`. The P99/max excursions do not violate this contract's explicit P95 gates and are retained rather than hidden. This evidence supersedes the performance failure for candidate version 0.1.0; it does not supersede that independent review's WITHHELD approval verdict. A new independent review must inspect and hash-bind the exact indexed candidate, tests, specification, and evidence before any lifecycle transition.
