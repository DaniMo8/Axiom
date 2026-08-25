# AGGEVID1 attempt 0007 independent review — 2026-08-25

Status: independent review of stable experiment files. No attempt file was
edited. This review makes no approval, publication, adoption or lifecycle claim.

## Pinned hashes

- `aggregate-evidence-release-owner-v7.ts`:
  `104574e62a5c407f0c507c323a3aacd81247460145f389a820a05851462233f6`
- `aggregate-evidence-release-owner-v7.test.ts`:
  `98e50fd62a4cb92f73927ffe53a941f47250ed4481c69e31c8fa34fd95307213`
- `benchmark-worker.mjs`:
  `6814308252937927cca1dff127754886124bb9b9ba4e99c5b432c53e4f82c832`
- `benchmark.mjs`:
  `ed4876ab8f6f26321acf6be7e4b06c1ac55989f81f113c0101daeba678e46f45`
- `README.md`:
  `2a6a4d2bf0bd650e35718725c77f30292d6f5173772074ae5c3499e0aafaabeb`
- `evidence.json`:
  `d96465517ad8f99ee4a417db3cb512419042b107debf532192f0a8e723d9e7b1`

## Reproduced gates and benchmark

- Focused suite: **5/5 passed**, 0 failed, 144.624 ms reported duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports; production imports
  approved).
- Thirty fresh benchmark processes produced one deterministic digest. Reproduced
  P95 was 58.5083 ms verification, 0.0894 ms activation and 58.5862 ms full load.
  P95 endpoint RSS delta was 10,915,840 bytes and heap delta 5,503,472 bytes.
  The decision correctly remained `honest-full-load-fail` against 25 ms.

The checked-in evidence reports 57.491 ms full-load P95. The independent run is
consistent and also fails. No baseline recalibration follows.

## Semantic comparison with attempt 0003

V7 forks v3's constants and validation implementation: exact frozen records and
dense arrays, UUID/contract/hash forms, portable paths, exact `Uint8Array`/
ordinary `ArrayBuffer` requirements, per-file/aggregate byte and 4096-row limits,
ordinal ordering, cross-release collision rules, copied-byte SHA verification,
pretty-two-space-plus-one-LF evidence equality, evidence digest, final aggregate
encoding/digest and metadata-only retention.

The intended semantic difference is ownership staging. V3 returns the active
aggregate immediately. V7 computes the same aggregate during verification,
registers it as inactive, and returns only an opaque complete batch owner. A
later activation exposes the precomputed aggregate without recomputation.

The focused parity evidence is narrow. It proves one two-release fixture has the
same digest and counts and retains a few substitution/conflict/getter checks. It
does not differentially execute the full v3 accepted/rejected corpus: every exact
shape, array adornment, path class, detached/shared/resizable/subclass case,
aggregate/file/canonical max and max-plus-one, release/row permutation, identical
shared path, mutation, revision binding or independent golden. Before v7 can
replace v3 as an oracle, a table-driven differential suite must assert identical
accept/reject class, digest, counts and projection for that entire corpus. This is
a P2 evidence gap now and a lifecycle blocker for replacement, not a demonstrated
semantic divergence.

The named conflict test mutates output bytes without updating the claimed digest,
so it may reject on byte disagreement before reaching the global conflicting-path
branch. A separately valid same-path/different-hash fixture is still required.

## Inactive owner registry and authority escape

Verification fully constructs and freezes the aggregate owner and metadata rows,
then inserts an `active:false` state in the private `owners` WeakMap. It next
inserts a private batch state containing the aggregate key and only then returns
the scalar batch owner. The public batch has no aggregate digest, row, aggregate
owner or release-owner property. Batch inspection returns only counts, release ID,
consumed state and zero-retention status. Binding and aggregate inspection require
the exact private aggregate key and `active:true`.

If inactive aggregate registration succeeds but batch registration throws, the
aggregate key remains only in local/private unreachable state and becomes
collectable; no caller receives authority. After batch return, only private
`BatchState.aggregate` can name the inactive key. Copied batch shapes reject.
No authority escape was found.

Global module WeakMaps, rather than a returned factory object, own the nominal
boundary. That is coherent for this isolated module but production must capture
authentic platform/publication dependencies rather than expose raw-byte issuance.

## Activation tail, reentrancy and partial transition

Before the terminal transition, activation authenticates the batch and retrieves
its private pre-registered aggregate state. The tail is exactly:

```text
aggregateState.active = true
batchState.consumed = true
return preallocatedAggregate
```

Both targets are mutable ordinary module-created data records. There is no
callback, await, Proxy/caller property access, hashing, canonicalization,
allocation, collection insertion or fallible validation between or after the
assignments. JavaScript cannot interleave ordinary user code between them. The
aggregate key is private during the transient active/not-yet-consumed state, so
that partial state is not observable. The second assignment is to an existing
writable property and is non-throwing under the module invariant. The owner is
returned only after both flips.

Replay then rejects on the consumed batch. Verification failure issues no batch.
The tests do not provide assignment/failpoint instrumentation, nested activation,
destroy or process-crash evidence, but source inspection supports the synchronous
no-throw tail. No internal P1 was found in this activation design.

## Zero byte retention

Private batch state retains only the preallocated aggregate key and scalar counts.
Private aggregate state retains frozen metadata rows and active state. No P-final,
P-template, output or evidence typed array is installed. Temporary copied bytes
and canonical buffers become unreachable after verification. Public inspection
deep-copies metadata only. `retainedSourceBytes:0` is accurate for the retained
owner graph, not a peak transient-memory claim.

## Digest parity breadth and binding limitation

The benchmark and valid parity test reproduce v3's aggregate digest
`d37159e4...e3b41`. V7 computes it once during verification and activation does
not hash. This is useful but insufficient parity breadth as described above.

`bindAggregateReleaseOwnerV7` authenticates active aggregate identity but still
accepts caller-supplied Project ID and expected revision. It does not consume an
authentic Project-lock snapshot/revision owner. Multiple bindings can be issued
from one active aggregate. Whether that is appropriate for independent Projects
must be fixed by the corrected production contract; current bindings are
experiment projections, not Project adoption authority.

## Benchmark accuracy and optimization direction

The benchmark uses exactly 256 sorted releases and 4096 outputs. Fixture creation
is outside timing. Full timing includes all byte copy/hash/canonical verification,
inactive registration and activation. Thirty fresh processes, nearest-rank P95,
digest equality, endpoint memory and full-load-only decision are honest. It lacks
exact byte-volume, peak transient memory, CPU/load, governed calibration and
cross-platform evidence.

V7 successfully removes v6's temporary aggregate issuance, deep projection copy
and second aggregate hash. Activation falls from several milliseconds to about
0.09 ms, while full verification remains about 58.6 ms P95. The next optimization
must target verification without narrowing it:

1. capture an authentic immutable publication-byte owner and hash stable leases
   directly rather than slice-copying every file solely to defend caller mutation;
2. research a governed typed batch/one-shot platform SHA-256 primitive instead of
   thousands of individual `createHash` object lifecycles; do not bypass type or
   capability governance because the current Node declarations omit an API;
3. stream or size-preallocate evidence and aggregate canonical UTF-8 construction,
   and avoid redundant evidence-byte digest work after exact canonical equality
   where an independent proof shows equivalence;
4. preserve single-pass path/collision/count indexes and zero retained bytes;
5. run full v3 differential/golden/hostile parity and peak-allocation evidence on
   every optimization.

The 25 ms full-load budget still fails; fast activation alone cannot satisfy it.

## Severity and disposition

- **Internal P1:** none demonstrated in inactive registration, authority escape,
  activation atomicity, replay or retained-byte semantics.
- **P1 lifecycle dependencies:** authentic publication-inventory/immutable-byte,
  platform-hash and Project-lock snapshot authorities remain absent, and the full
  performance gate fails.
- **P2 evidence/policy:** differential parity breadth, valid collision branch,
  failpoints/reentrancy/destroy, independent literal goldens, peak memory and
  cross-platform calibration remain incomplete.

Attempt 0007 is a meaningful performance/atomicity research correction but remains
**research-only and not lifecycle-eligible**. No approval claim is made.
