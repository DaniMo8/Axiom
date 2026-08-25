# AGGEVID1 parallel verification worker contract — 2026-08-25

Status: research and executable acceptance contract. This creates no request
transition, approved worker, aggregate authority, publication, adoption, or
permission to change the 25 ms budget.

## Authority sequence

Parallel execution changes mechanics only:

**verify every exact release → compose one complete aggregate → prepare one
Project handoff → separately adopt → separately review the originating command**.

No child result, progress message, fallback, approval, aggregate hash, handoff or
adoption receipt may skip an authority boundary. A worker never receives Project
mutation authority and never issues the final nominal aggregate owner.

## Factory and protocol

A factory-owned `AggregateEvidenceVerificationWorkerOwner` captures the trusted
worker image, platform hash owner, publication-inventory/immutable-byte owner,
limits, fallback kernel and result validator. Public APIs accept no callback,
script URL, worker handle, hash adapter, register/replace hook or caller-supplied
membership digest.

The main thread exact-scans the complete frozen inventory before proportional
allocation. It binds protocol version, operation ID/generation, release-set ID,
ordered expected release identities, 1–256 releases, no more than 4,096 output
rows, unique-path upper bound, exact file/byte totals and no more than 1 GiB
aggregate input. Reject accessors without invocation, sparse/adorned/symbol arrays,
unsafe arithmetic, invalid portable paths, SharedArrayBuffer, resizable storage,
typed-array subclasses and detached input before snapshotting.

Workers receive only factory-created snapshots or exclusive immutable leases.
Transferring caller buffers is forbidden. Snapshot chunks are at most 4 MiB with
no more than 32 MiB concurrently in flight per operation. Every message binds
protocol, pool nonce, operation ID/generation, deterministic release partition,
sequence and input digest. Workers return metadata, canonical evidence results,
stable findings and byte ledgers—never source/evidence bytes or authority objects.

## Deterministic modes

The same kernel must produce byte-identical results with zero, one and two workers.

- Zero workers run bounded continuations as a compatibility oracle; this is not
  permission to block the creator thread.
- One worker verifies the complete ordered inventory.
- Two workers receive whole releases by `releaseIndex % 2`.
- The host merges only by canonical release index, never completion order.
- Global path collisions, total/unique counts, aggregate canonical bytes and final
  SHA-256 are computed once against the complete expected membership.
- Multiple failures settle to the earliest canonical tuple
  `{releaseIndex, phaseOrdinal, outputIndex, stableCode}`.

Unknown, duplicate, late, skipped, wrong-nonce, wrong-operation, wrong-generation,
wrong-partition and post-terminal messages are rejected before proportional
allocation or authority publication.

## Progress and cancellation

Creator stages are Preparing release verification, Verifying release files,
Composing verified release set, Validating release set and Release set ready.
Show exact releases, files and bytes with fixed denominators; never synthesize a
cross-measure percentage or show 100% before host acceptance. Child release rows
remain in canonical order and are staging evidence only.

Check cancellation before/after every snapshot chunk, file hash and canonical
evidence operation; at least every 4 MiB or 256 output rows; before aggregate
canonicalization; and immediately before terminal publication. Cancellation
acknowledgement targets remain P95 ≤ 50 ms and maximum ≤ 100 ms. It releases all
buffers/results, rejects late messages and issues no aggregate owner. Closing
Activity or changing workspaces does not cancel.

Timeout before aggregate-owner handoff is failed/interrupted or exact fallback,
never unknown. Exact fallback is allowed only while the scheduler retains the
authoritative snapshot and no result for that sequence was accepted. Successful
fallback is labelled Completed without acceleration and has separate performance
evidence. Unknown is limited to ambiguity about whether the host issued the
nominal aggregate owner; reconciliation is by operation identity and never blind
retry.

## Performance evidence

The unchanged 25 ms P95 covers complete load: preflight, snapshot/lease, queue and
dispatch, transfer/copy, every file/evidence hash, canonical comparison, host
merge/result validation, aggregate canonicalization/hash and nominal owner
issuance. Metadata-only, worker-compute-only and activation timings are diagnostic.

Worker startup may be excluded only for a contractually preinitialized governed
pool and must be measured/gated separately during application initialization.
Warm measurements still include queue delay, dispatch and result settlement.

For 30 fresh controller processes per zero, one-warm and two-warm mode, plus cold
worker creation and worker-unavailable fallback, record:

- every phase duration and full wall time;
- main-thread longest synchronous task and browser long-task evidence;
- RSS, heap, external, ArrayBuffer and peak in-flight bytes;
- copied, transferred and retained bytes;
- cancellation acknowledgement at early/middle/pre-aggregate/pre-terminal points;
- exact digest, findings, row/unique counts and failure-selection parity; and
- OS, CPU, Node/browser, worker image and source/test hashes.

A failed profile stays append-only failed evidence. It cannot borrow a pass from
another mode, omit copy/dispatch work, silently warm a cold contract, or update a
baseline.

## Acceptance criteria

1. Complete v3 differential parity passes before worker comparison.
2. Zero/one/two modes return identical accepted projections and stable failures.
3. Partition/completion/chunk permutations cannot change identity or ordering.
4. A failed/omitted child produces no partial aggregate.
5. Every input/result/timer/worker ledger returns to zero after all terminals.
6. Caller storage is never detached or lent mutably.
7. Host validation rejects every malformed/late/duplicate result.
8. Progress is exact, monotonic, focus-neutral and never optimistic.
9. Cancellation targets pass without aggregate or Project mutation.
10. Timeout/fallback cannot double-publish or cross a cancellation tombstone.
11. Functional success and performance qualification remain separate receipts.
12. Aggregate readiness proves no Project change.
13. Project handoff, adoption and originating-command retry each require a new
    independently fenced preview and receipt.

Passing this contract produces worker evidence only. Production still requires
authentic publication-inventory, immutable-byte, platform-hash and Project-lock
snapshot owners plus ordinary independent approval, atomic publication and exact
per-Project adoption.
