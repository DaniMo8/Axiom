# AGGEVID1 attempt 0012 independent review — 2026-08-25

Status: independent review of the stable isolated attempt and append-only benchmark.
The experiment and benchmark were not modified or rerun. No approval, publication,
adoption or lifecycle advancement is claimed.

## Pinned files

- `aggregate-evidence-release-owner-v9.ts` —
  `4db449a83f9f5a6b412736b47776e10a3cc6f53ac37bc0bbed004baac796a812`
- `aggregate-evidence-release-owner-v9.test.ts` —
  `3601aae819d7bb5bd2b4296e5bbe0faa02931c3cf16ce835da84e029fcf6311d`
- `v3-v9-directed-differential-corpus.test.ts` —
  `092c7cba397631837d67eb6c3f1babfdb71fcfa45c41750c053a4834060ea5de`
- `benchmark-worker.mjs` —
  `d1d25a5629c7b678ccd66d85b71c893af5c0d9198c72d539b7fe507e7e071f90`
- `benchmark.mjs` —
  `4bf135d42da9ec8a68916605846a2e8e9c988a5a1ac53ae1bfa2c5bad9a421c1`
- `benchmark-run-2026-08-25T0534Z.json` —
  `dad0e4cd827e663f0437d2ce27b821a087d27a3165b884f1f2a9911a288462ad`
- `evidence.json` —
  `83b0b9dd928e28999f1cd6c9860a4848f368d382ebe30a21744d8cbfa42f2496`
- `README.md` —
  `abd7dd2e9a01efbb013028c87a3aebdcdaf67e218426053c5e3e02282af9164a`

## Reproduced gates

- Focused suite: **17/17 passed**, 0 failed, 351.891 ms.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports).

## One-pass and pre-copy audit

V9 removes V8's separate `completePreflight` traversal. It performs one caller-
descriptor/metadata traversal that fills preallocated release/output arrays and a
single global path Map, followed by one source-byte copy/hash/canonical comparison
traversal. In that useful sense, the **one metadata pass plus one copy pass claim is
accurate**. Individual fixed records are descriptor-checked once, although field
values are subsequently accessed directly and helper calls allocate metadata more
than once.

The metadata pass establishes before the first source-byte copy:

- exact frozen root/release/reference/array shapes, count ceilings and dense arrays;
- release/contract identity and ordering, path/digest grammar and local output order;
- the complete 4,096-row and 1 GiB ledgers;
- all cross-release output path/hash conflicts; and
- expected pretty+LF canonical evidence bytes and their 16 MiB ceiling.

Thus the 0011 global-conflict defect is closed. The preallocated `pre`/`outputs`
arrays, global conflict Map and expected canonical buffers are intentionally
proportional metadata/canonical allocations before copying source bytes; the claim
is not reject-before-all-allocation.

## P1 — expected canonical length is computed but not compared before copy

The README/evidence say expected canonical evidence bytes/**length** are validated
before copy. V9 computes `expectedEvidence.byteLength`, checks only its maximum, and
stores the caller `evidenceLength`. It does not compare those lengths in the
metadata pass. The equality check occurs after P-final, P-template and every output
for the release have already been copied and hashed.

Consequently a hostile release with an obviously wrong evidence byte length can
still force proportional artifact copying before a metadata-detectable rejection.
The prior P1 is narrowed but not fully closed. The smallest correction is an
immediate `evidence.byteLength === expectedEvidence.byteLength` check before storing
the preflight row. Content/digest comparison properly remains in the owned-copy pass.

Aggregate canonical length is also checked only after all copies. Current exact
count/path/hash bounds appear to keep its scalar projection well below 16 MiB, but
that implication should be proved with checked arithmetic or preflighted explicitly
rather than relied on informally.

## Semantic parity

The directed corpus retains 79 intended scenarios across valid permutations,
literal pretty+LF golden digest, exact shapes/counts/order, portable Unicode paths,
shared/conflicting outputs, canonical evidence transformations, byte mutation,
detachment/SAB/subclass storage, non-zero-offset views, getter-zero root/dense-array
boundaries and Project-binding scalars. V9 matches v3 accept/reject category and
complete accepted projection in those scenarios. The full-size deterministic digest
also remains `d37159e4…e3b41`.

This is strong compatibility evidence for the enumerated corpus, not exhaustive
parity. In particular it contains no every-field getter matrix, Proxy/reentrancy,
allocation failpoints, mutation at every copy boundary, exact 64 MiB/1 GiB boundary
fixtures, or aggregate-canonical limit proof.

## Nominal authority and activation

The complete aggregate is frozen and registered inactive before the nominal batch
escapes. Activation requires the exact WeakMap-issued unconsumed batch, looks up the
pre-registered aggregate, performs only `aggregateState.active = true` followed by
`batchState.consumed = true`, and returns the existing object. These are private
ordinary scalar assignments with no allocation, await, callback, caller property
access or Map insertion after the first transition. Forged/spread batches reject,
and the complete batch activates exactly once.

The public projections contain scalar metadata/digests and defensively reconstructed
rows; source/evidence bytes are absent from retained owner state. Binding remains a
repeatable projection, not consumption of authentic Project transaction/revision
authority.

## Remaining P1 external/hostile authority gaps

These are explicitly disclosed by the attempt and remain lifecycle blockers:

- The issuer accepts raw frozen fixture records, not a nominal complete
  AX-TOOL-CAP-015 evidence/publication-inventory owner with immutable byte leases and
  Project/release provenance. Matching caller-created bytes can self-assert the
  input. Production composition must consume one authentic complete subordinate
  owner exactly once.
- Proxy safety is not claimed. `Object.getPrototypeOf`, `Object.isFrozen`, own-key/
  descriptor reflection and subsequent direct field reads can execute Proxy traps,
  allow different descriptor/read values and reenter issuance. The ordinary-record
  trust boundary requires canonical-byte decoding or an authenticated nominal
  decoder result; reflection cannot prove non-Proxy status.

## Benchmark audit

The append-only run honestly reports 30 fresh processes at exactly 256 releases and
4,096 rows, unchanged 25 ms P95, uncalibrated status and endpoint-only memory. Its
pinned source, fixture-worker and harness hashes exactly match the reviewed files;
the worker hash binds the fixture generator. The deterministic digest matches the
full-size prior attempts.

Full P95 is **49.4031 ms**, improving 32.0% from V8's 72.6185 ms and 14.1% from
V7's 57.491 ms, but remaining about 1.98x the 25 ms limit. Activation is 0.0962 ms.
This is an honest performance failure; it cannot support lifecycle advancement.

Remaining P2 benchmark/provenance gaps:

- `evidence.json` names but does not hash the append-only run receipt.
- The receipt does not bind the test corpus, Node executable/version, OS/CPU,
  repository revision or machine/load policy.
- Only endpoint memory deltas are reported, not peak memory during preallocated
  metadata arrays, expected-canonical buffers, source copies and aggregate encoding.
- Exact total fixture bytes/distribution are implicit in the worker hash rather than
  projected as auditable benchmark dimensions.

## Remaining P2 implementation evidence

- No allocation/failpoint suite proves failure atomicity and cleanup at every array,
  Map, encode, copy/hash, freeze and WeakMap-registration boundary.
- `inspectAggregateReleaseOwnerV9` deep-reconstructs all rows on every call. It is
  defensive but O(N), not a precomputed O(1) query surface.
- Getter-zero tests cover root and release-array elements, not every nested record
  field and output index.
- Expected canonical bytes are retained transiently for every release at once; a
  safe streaming/fused encoding strategy may reduce peak allocation, but must retain
  the pre-copy length proof and exact literal parity.

## Disposition

Attempt 0012 is a meaningful improvement: it removes the redundant full scan,
closes global conflict checking before copy, preserves the reviewed semantic corpus,
keeps the credible nominal inactive-owner activation tail, and materially improves
performance. It still fails to compare expected/caller evidence lengths before
artifact copies, lacks Proxy-safe and authentic subordinate authority boundaries,
and fails the unchanged performance gate. It remains **research-only and not
lifecycle-eligible**. No approval claim is made.
