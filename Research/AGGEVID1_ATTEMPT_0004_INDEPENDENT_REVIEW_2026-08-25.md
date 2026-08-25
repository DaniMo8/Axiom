# AGGEVID1 attempt 0004 independent review — 2026-08-25

Status: independent review of stable experiment files. No attempt file was
edited. This document makes no approval, publication, adoption or lifecycle
advancement claim.

## Pinned hashes

- `aggregate-evidence-owner-factory-v4.ts`:
  `c8d1c5a67646889b792fc284a382000de1446158def8b2922bcdfb46d05e55a1`
- `aggregate-evidence-owner-factory-v4.test.ts`:
  `cfd4ec05c0ef5b1df2d84580c9b6ebef97a22371229494d482b812af578185f9`
- `benchmark-worker.mjs`:
  `8dbac194982cd37a6485fcad84a4b2f16b79280371473955bafa59ec4bc878cf`
- `benchmark.mjs`:
  `da639f677f6420fd8666865335abf01fefb43d5abe6260d89a463b7fa14b436b`
- `README.md`:
  `f8518a6cc8d7a0bcb9da7979d12271c8be05a681ea8f88988049f4a61f9d100a`
- `evidence.json`:
  `c0aa64fcd54aae6c9bcc440a87eef6e32b6ec24177f63ea005bac347d01b9ad3`

## Reproduced gates and benchmark

- Focused suite: **4/4 passed**, 0 failed, 156.2273 ms reported duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports; production imports
  approved).
- Thirty fresh benchmark processes produced one deterministic digest. Reproduced
  P95 was 75.8986 ms for chain verification, 6.4931 ms for aggregate composition
  and 81.9136 ms end to end. The decision was correctly
  `honest-full-load-fail` against the unchanged 25 ms budget.

The checked-in evidence reports an earlier 103.0952 / 11.0351 / 112.368 ms
verify/compose/end-to-end P95. Both series fail the same full-load budget. The
composition-only result is diagnostic and cannot substitute for the contracted
end-to-end measurement.

## Factory and nominality findings

The factory owns private WeakMaps for chain and aggregate owners. Composition
accepts only chain identities issued by that exact factory; copied shapes,
raw rows and owners from another factory reject. There is no public digest
callback or registration hook. This is a useful experimental nominal split.

Chain issuance delegates exact bytes, hashes, evidence canonicalization, paths,
per-row counts and zero-retention behavior to stable attempt 0003, then retains
only its deeply frozen metadata projection. This remains an explicit Node/direct-
byte stand-in, not authentic AX-TOOL-CAP-015, platform-hash or publication-byte
authority.

## Canonical, collision and retention preservation

- The v3 two-space JSON plus one LF evidence format is preserved by chain
  issuance. Aggregate composition constructs the established ordered row shape
  and uses the same pretty-plus-LF aggregate encoding.
- V3 portable-path validation is applied before a chain owner exists.
- Composition rechecks release identity, ordinal contract order, the 4096 total
  output-row ceiling and cross-chain path collisions. Identical path/hash sharing
  remains legal; a different hash blocks.
- Chain and aggregate states retain metadata only. Inspection returns defensive
  frozen graphs and reports zero retained source bytes. No source/evidence typed
  array is stored in either v4 WeakMap.

## P1 findings

### P1 — compose owner array invokes hostile accessors and accepts adornments

`composeAggregateRelease` checks Array prototype, frozen state and numeric length,
then calls caller-controlled `value.map(...)`. It does not descriptor-scan exact
dense canonical indices, symbols or extra string keys. An independent probe placed
a frozen getter at index `0`; composition invoked it once before rejecting the
returned foreign value. A valid adorned array would proceed because extra keys are
never checked.

This violates getter-count-zero and exact owner-array requirements at an authority
boundary. Descriptor-copy every canonical index after exact names/symbol/prototype/
length validation, then operate only on the copied owner list. Add accessor,
sparse, symbol, extra-key and Proxy/reentrancy tests.

### P1 — aggregate artifact-byte ceiling is lost across chain owners

Each call to the v3 single-row issuer independently permits up to its aggregate
byte ceiling. V4 chain state retains no verified total artifact/evidence byte
count, and `composeAggregateRelease` checks only output rows. Therefore as many as
256 individually valid chain owners can compose while collectively representing
far more than AGGEVID1's aggregate artifact-byte ceiling.

The factory split must carry authenticated verified byte counts in private chain
state and use safe aggregate preflight arithmetic before canonicalization or
consumption. Public scalar counts need not confer authority. Exact aggregate max
and max-plus-one tests must prove failure leaves every input chain live.

## Liveness, replay and consume semantics

Within a synchronous, non-reentrant ordinary-array call, the implemented ordering
is coherent:

1. authenticate every chain and reject consumed owners;
2. validate all release/order/row/collision rules;
3. allocate/hash the aggregate and install its private state;
4. mark every chain consumed;
5. return the aggregate owner.

Validation or aggregate allocation/hash failure occurs before consumption, so the
same chains can be corrected/retried. After success every input rejects replay.
Consumed chains remain inspectable with `consumed:true`; this is a tombstone-like
projection rather than destruction, and their metadata cannot re-enter composition.
The final `used` assignments are private ordinary-property writes with no callbacks
or allocations, and the owner does not escape until all are complete.

However, the hostile accessor above introduces reentrancy before this ordering is
established. Exact descriptor copying is required before the synchronous atomicity
argument is valid. Tests also omit duplicate input identity, failed-compose retry,
all-input consumed assertions, and reentrant nested compose.

Attempt 0004 exposes no aggregate consume/destroy or authentic Project-lock bind.
That makes it an incomplete research slice rather than a defect in its narrow
compose operation. A later contract must define whether one aggregate may authorize
multiple independent Project handoffs and how its liveness/destruction interacts
with already transferred bindings.

## Benchmark audit and P2 gaps

The worker constructs exactly 256 sorted chains and 4096 total unique output rows.
The timed full load includes factory creation, all direct-byte chain issuance and
aggregate composition; fixture construction is outside the timer. The controller
uses 30 fresh processes, nearest-rank P95, digest determinism and an explicit full-
load decision. Its failure classification is honest.

The worker measures RSS and heap endpoint deltas but the controller discards them.
There is no peak/transient memory, byte-volume, CPU/load, independent canonical
oracle, governed machine or cross-platform report. The phase split is useful
diagnosis, not authority to reinterpret the budget. Performance remains a failed
gate.

Other P2/external gaps remain: the chain issuer is public experimental direct-byte
issuance rather than captured authentic AX-TOOL-CAP-015/publication-byte authority;
Node hashing is not platform authority; the aggregate encoding still lacks a
literal independent golden in this attempt; and Project-lock snapshot/revision
binding is absent.

## Disposition

Attempt 0004 materially improves nominal composition and honestly measures the
full-load budget, but hostile owner-array access and missing aggregate byte
accounting are P1 blockers. The full-load performance budget also fails. It remains
**research-only and not lifecycle-eligible**. No approval claim is made.
