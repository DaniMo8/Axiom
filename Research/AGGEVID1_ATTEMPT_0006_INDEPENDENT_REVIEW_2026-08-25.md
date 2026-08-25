# AGGEVID1 attempt 0006 independent review — 2026-08-25

Status: independent review of stable experiment files. Attempt files were not
edited. No approval, publication, adoption or lifecycle advancement is claimed.

## Pinned hashes

- `aggregate-evidence-batch-owner-v6.ts`:
  `def7245bf6cb533c6899245d6cf0519992abc3db65940452df103b1dacca3524`
- `aggregate-evidence-batch-owner-v6.test.ts`:
  `cb416006d003e378eceec702f32e01cd6554d2fd801c8af8272aea185cbea96d`
- `benchmark-worker.mjs`:
  `08bb46852d765f622132aeb54571e6a53c2cd7e9935d6ecdcb223e0b41575066`
- `benchmark.mjs`:
  `049ce5364716b33ef361963cfd9329df2e00cf5430777eaad8ecc24cf0f0ad48`
- `README.md`:
  `b008afac86168f93db42eec2ce9d9f9d0f7228c084568bf3c47df34196200d0b`
- `evidence.json`:
  `419895b70dc68c2924cdff702af4f27b170a2f0779ae8a62fdf80faa2ebbf0c2`

## Reproduced gates and benchmark

- Focused suite: **4/4 passed**, 0 failed, 155.9902 ms reported duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports; production imports
  approved).
- Thirty fresh benchmark processes produced the same digest. Reproduced P95 was
  69.3787 ms verification, 5.2021 ms composition and 74.5909 ms full load. P95
  endpoint RSS delta was 8,331,264 bytes and heap delta 3,270,136 bytes. The
  harness correctly returned `honest-full-load-fail` against 25 ms.

The checked-in series reports 68.9211 ms full-load P95. Both runs are consistent
full-load failures. No baseline change follows.

## Complete-batch authority finding

Attempt 0005's post-verification subset/cross-batch defect is closed. V6 issues
one nominal `VerifiedReleaseBatchOwnerV6` from one v3-verified complete input.
Composition accepts exactly that same-factory WeakMap identity, not an array,
row, release owner, digest or callback. The batch's public shape and inspection
expose only release ID, counts, consumed state and zero-retention status. Rows and
per-release owners have no public representation. Copied shapes, another factory's
owner, arrays and multi-batch wrappers reject.

Thus, once a v6 batch owner exists, a caller cannot select a subset or combine
members from separate batches. Successful composition consumes the whole batch
identity exactly once.

There remains an upstream authority limitation: the direct experimental caller
still supplies the raw aggregate input, so “complete” means complete relative to
that supplied array. A caller can omit a release before issuance because no
authentic publication-byte/release-inventory owner defines the expected set. This
is not a v6 projection escape; it is the explicit missing production authority.
It remains a P1 lifecycle/authority blocker until the factory captures that owner
and the batch binds its exact inventory generation/digest.

## V3 projection and retained authority

`issueVerifiedReleaseBatch` creates a nominal v3 owner internally and immediately
inspects it. The resulting rows are accepted only through that causally local
nominal issuance; no public overload accepts a v3 projection or caller-provided
rows. V6 keeps the deeply frozen metadata projection private in `BatchState` and
later `AggregateState`. Neither inspection leaks it. The temporary v3 owner is a
local WeakMap key and becomes unreachable after issuance.

No byte view appears in v3's projection. V6 state retains only paths, hashes,
IDs, counts and frozen arrays. Source/evidence bytes and the temporary v3 key are
not strongly retained by v6. `retainedSourceBytes:0` is accurate for its retained
owner graph, though peak transient copies remain outside that scalar.

The v3 projection is still an experiment-local structural bridge rather than a
production nominal port. Production must replace it with one private factory-owned
verification result; exporting or accepting the projection would reopen forgery.

## Failure and consume ordering

Verification failure occurs inside v3 before a v6 batch owner is created. During
composition, v6 authenticates the live batch, serializes/hashes its private rows,
allocates and freezes the aggregate owner, and inserts complete aggregate state
before flipping `state.consumed = true`. After that flip, only the already-created
owner is returned. There are no callbacks, awaits, caller property reads,
allocations, hashing or Map insertion in the terminal tail.

For this synchronous private-state experiment, failure before consumption leaves
the batch live; success consumes it once and replay rejects. Aggregate state does
not escape before the flip. The tests prove verification failure, wrong-factory/
forgery neutrality, one success and replay, but do not inject digest/allocation/
Map failures, inspect liveness after a forced composition failure, test destroy,
or exercise Proxy/reentrancy. Those remain P2 evidence gaps rather than an observed
tail defect.

## Canonical and semantic preservation

V3 remains the exact-byte, portable-path, collision, aggregate-row/byte-limit,
pretty-two-space-plus-LF and zero-retention oracle. V6 recomputes row and unique
path counts defensively and rejects a conflict if one somehow appears in the
private projection. Its composed digest is byte-identical in the benchmark to
the established `d37159e4...e3b41` fixture digest.

The focused v6 suite delegates rather than repeats the full hostile/path/limit/
canonical corpus. Continued reliance is acceptable only while the pinned v3
implementation remains an isolated dependency; an optimized replacement needs
byte-for-byte parity and the full negative corpus.

## Benchmark and duplicate-work audit

The worker constructs exactly 256 sorted releases and 4096 total outputs. Fixture
construction is outside the timer; the timer includes factory creation, full v3
byte verification, v3 aggregate issuance, v3 deep metadata inspection, v6 batch
issuance and v6 composition. The controller uses 30 fresh processes,
nearest-rank P95, digest equality and full-load-only pass/fail. Endpoint memory is
reported honestly, though peak/transient memory and exact byte volume are absent.

The disclosed duplicate work is real:

1. v3 validates all rows, builds paths/counts, canonicalizes and hashes the final
   aggregate, and issues a temporary aggregate owner;
2. v3 inspection deeply copies the complete metadata graph;
3. v6 traverses paths/counts again and later serializes/hashes the same aggregate
   again.

Composition's 5.2 ms P95 is diagnostic, not permission to exclude verification.
The full 74.6 ms P95 fails the contract.

The next attempt should privately retain v3's already authenticated aggregate
digest and metadata in an inactive preallocated batch/result state, then make
composition a no-rehash activation/consume operation. Better still, replace v3
with a dedicated single-pass verifier under authentic immutable publication-byte
leases: preflight once, hash every byte once, construct/sort/index rows once,
stream canonical evidence/aggregate hashing once, and issue the complete batch-
bound aggregate directly. Parity must be proven against pinned v3 golden and
negative oracles before removing the duplicate oracle.

## Disposition

No new candidate-internal P1 was found in v6's post-issuance complete-batch or
consume semantics. The attempt-0005 subset/cross-batch representation is closed.
Authentic upstream inventory/platform-hash/Project-lock authority remains a P1
lifecycle dependency, and the full-load performance budget fails. Proxy,
failpoint, destruction, peak-memory, independent-golden and production integration
evidence remain incomplete. Attempt 0006 is **research-only and not lifecycle-
eligible**. No approval claim is made.
