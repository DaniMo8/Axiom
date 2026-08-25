# AGGEVID1 attempt 0005 independent review — 2026-08-25

Status: independent review of stable experiment files. Attempt files were not
edited. This review grants no approval, publication, adoption or lifecycle
advancement.

## Pinned hashes

- `aggregate-evidence-owner-factory-v5.ts`:
  `7a724b3b8e44e0970c0a7677aac9aafe7c8076f4dcceb37129e5aa9ba6434253`
- `aggregate-evidence-owner-factory-v5.test.ts`:
  `711da4dfb46fd0f1cc94fc3e80ced0350f2e0e86b708381ef41372f8ce32db0f`
- `benchmark-worker.mjs`:
  `ed48e27b669f8e0da999cd4c22169f3c09e641575c88bba886b15bdc3c8e29a3`
- `benchmark.mjs`:
  `09308d6d47a1be2dae163f75c446d1f64a814e8dff67acb54e2f3feeab045f73`
- `README.md`:
  `aafd532effb3ea2386b130df79c36ccd82c8200867dac1447adb335e35d60059`
- `evidence.json`:
  `2af60ab8b2b516a13a14a1d2b12c2de2b228cbe694166bbd684c7d1137c62246`

## Reproduced gates and performance

- Focused suite: **5/5 passed**, 0 failed, 180.2966 ms reported duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports; production imports
  approved).
- Thirty fresh benchmark processes produced the same aggregate digest. Reproduced
  median/P95 were 78.3989/131.4730 ms verification, 6.6028/17.8262 ms composition,
  and 84.5520/149.1521 ms end to end. P95 endpoint RSS delta was 9,650,176 bytes
  and heap delta 5,744,888 bytes. The decision correctly remained
  `honest-full-load-fail` against 25 ms.

The checked-in evidence reports a lower earlier 101.7248 ms full-load P95, which
also fails. Neither series authorizes baseline adjustment.

## Corrected attempt-0004 findings

### Exact getter-zero chain-owner array scanning

`denseOwners` authenticates Array prototype and frozen state, rejects symbols,
reads `length` and every canonical index only through data descriptors, and
requires the exact dense own-name set. Sparse, accessor, string-adorned, symbolic,
mutable and over-limit arrays reject before element access through normal array
methods. The focused getter test observed zero invocations. The attempt-0004
`value.map` accessor defect is corrected for ordinary non-Proxy arrays.

### Typed-array preflight

Byte preflight requires exact `Uint8Array.prototype`, obtains buffer and length
through captured intrinsic typed-array getters, requires exact ordinary
`ArrayBuffer.prototype`, rejects resizable storage and detached access, and rejects
zero length. SharedArrayBuffer and subclasses reject in focused tests. V3 later
applies its per-file maximum and complete exact-byte/hash/canonical verification
before any v5 chain owner is issued.

Detached and resizable cases are asserted by source behavior but are not included
in the five focused tests. Proxy `instanceof`/prototype traps remain the stated
platform gap.

### Authenticated aggregate byte accounting

One batch call first exact-scans every release/output byte length, then invokes
the v3 oracle on the complete batch. Only after that nominal verification does v5
issue chain owners whose private WeakMap states carry `verifiedInputBytes`.
Composition exact-scans/authenticates every chain and checked-sums those private
counts against 1 GiB before row traversal, canonical serialization, hashing,
aggregate installation or consumption. Caller-projected counts cannot forge this
ledger. This corrects attempt 0004's lost aggregate byte accounting.

The arithmetic should still be strengthened so P-final + P-template + evidence
uses checked addition before the first output is added, rather than relying on
practical ArrayBuffer platform maxima. Exact aggregate max/max-plus-one and
failure-before-consume tests are absent.

## P1 — verified batch completeness is not retained

The batch verifier accepts one exact frozen release set and v3 verifies it as a
complete aggregate, but v5 immediately decomposes that result into independent
chain owners. No nominal batch owner, batch inventory digest, expected chain count
or exact membership set survives. `composeAggregateRelease` therefore accepts:

- any sorted nonempty subset of chains returned by one verified batch; or
- a sorted combination of live chain owners returned by separate batch calls in
  the same factory, provided release ID, counts and collisions agree.

It then issues a new aggregate owner and consumes only the selected chains. Omitted
chains remain live. This permits partial aggregate authority even though AGGEVID1
requires one complete aggregate release identity and rejects partial adoption.
Each chain is authentic, but authenticity of members is not completeness of the
set.

Smallest correction: issue a private nominal `VerifiedReleaseBatchOwner` binding
the exact release ID, ordered contract membership, complete row/unique-path counts,
aggregate verified-byte total and batch digest. Aggregate issuance must consume
that batch as a unit. If public chain projections are needed for inspection, they
must not be independently composable. Alternatively, bind every chain privately
to one batch identity and require exact full membership once, rejecting subsets,
supersets and cross-batch mixtures before consumption.

## Failure atomicity, replay and retention

For an exact ordinary owner array, composition ordering is sound:

1. exact-copy and authenticate all owners;
2. reject replay and checked-sum authenticated byte counts;
3. validate release/order/rows/collisions;
4. allocate and hash the aggregate;
5. install private aggregate state;
6. flip only private ordinary `used` booleans;
7. return the owner.

All validation/allocation/hash failures occur before consumption. The test proves
an unsorted failure leaves an inspected chain unconsumed; successful composition
then makes replay reject. No callback, await, getter-capable caller access or
allocation occurs in the terminal consume loop, and the aggregate owner does not
escape before all flips complete.

Coverage still lacks duplicate identical chain input, aggregate-byte max-plus-one,
collision failure retry, every-input consumption, nested Proxy reentrancy and
destroy semantics. The batch-completeness P1 means the atomic unit is currently
the caller-selected subset rather than the verified batch that the contract needs.

Successful v5 chain and aggregate WeakMap states contain only metadata and scalar
counts. The temporary v3 owner and byte copies are not retained by v5 after batch
issuance; its local key becomes unreachable. Inspections are defensive frozen
metadata graphs. `retainedSourceBytes:0` is accurate for v5 retained state, though
it is not peak transient-memory evidence.

## Benchmark accuracy and optimization direction

The benchmark creates 256 sorted releases with exactly 16 outputs each, or 4096
total rows. Fixture construction is outside the timer. The full timed operation
includes factory creation, batch byte verification/chain issuance and aggregate
composition. Thirty fresh processes, nearest-rank percentile calculation,
deterministic digest, phase reporting, endpoint memory deltas and full-load-only
pass/fail interpretation are appropriate. It remains uncalibrated and lacks peak
memory, exact byte-volume and machine-load reporting.

The dominant cost is structurally duplicated work. V5 asks v3 to validate,
canonicalize, hash and issue a complete temporary aggregate, deeply inspects/copies
that aggregate into chain metadata, then v5 validates/canonicalizes/hashes the
aggregate again. Optimization should not weaken verification:

1. replace the temporary v3 aggregate dependency with a dedicated batch verifier
   that preflights once, hashes each authentic immutable byte lease once and builds
   private canonical rows once;
2. issue one exact batch-bound aggregate owner directly, or consume a nominal
   complete batch owner without decomposing/recomposing it;
3. use authentic immutable publication-byte leases and incremental platform hashing
   to avoid copy-then-discard where the byte-owner contract permits a lease;
4. sort/validate/path-index once, serialize each canonical evidence body once and
   build the final aggregate stream incrementally;
5. retain only metadata after issuance and measure peak transient bytes separately.

Metadata-only composition being within 25 ms is diagnostic; the unchanged budget
still applies to the complete contracted load, which currently fails.

## Other P2/external gaps and disposition

Node hashing and direct input bytes remain experiment mechanics rather than adopted
platform-hash, AX-TOOL-CAP-015 or publication-byte owners. Authentic Project-lock
snapshot binding, literal independent canonical goldens, Proxy containment,
destruction, calibrated peak-memory/cross-platform performance and production
adapters remain absent.

Attempt 0005 corrects both attempt-0004 P1s but introduces or exposes a P1 verified-
batch completeness gap. The full-load performance budget also fails. It remains
**research-only and not lifecycle-eligible**. No approval claim is made.
