# PUBINV01 attempt 0007 independent review — 2026-08-25

## Scope and immutable pins

Independent review of frozen `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0007` against `CONTRACT.md` and the attempt-0006 independent review. No candidate, production or lifecycle file was edited.

- `IMPLEMENTATION.md`: `fc881468d176566a6ef4df17129dc896fab0a65f76f3066462ec69b9df4f92e7`
- `README.md`: `934369ff0a363190702ab73a9e73e222d71df1313f503cd2a9ccc1435ff332e0`
- source: `564d525ac8552b1fda417ef434c1c4e3e214648b53c7e18949420d34e6856280`
- tests: `67e0540c7d673ff0ba753318c48ad2f62044b5d65cb3177aa1de6e60fa6dd280`

The independently reproduced hashes exactly match the supplied pins.

## Reproduced gates

- Focused Node suite: **20/20 pass**, not 18/18. The pinned test file contains the 18 inherited cases plus two attempt-0007 correction cases.
- `npm run typecheck:experiments`: **fail** at test line 515 because the repository's `StrictAssert` declaration has no `strictEqual` member.
- `npm run experiments:verify`: **pass** (`89` active benchmarks, `123` test oracles, `69` browser fixtures, `6` rejected candidates, `2` retired evidence records).
- `npm run governance`: **pass** (`1902` contracted exports; production imports approved).

The typecheck failure is reproducible against the pinned immutable bytes and must not be reported as a passing gate. It is a test typing defect, not evidence of a runtime authority failure.

## Attempt-0006 P1 corrections established

1. **Latest receipt publication is pre-registered and scalar-only.** Every receipt owner receives a private mutable latest cell and bounded history before it can become live. Staging captures that existing cell. `activateReceipt` runs its failpoint before mutation, then assigns only `latest.receipt` and `entry.active`; there is no later WeakMap/Map operation. `readTerminalReceipt` performs O(1) lookup of the pre-registered cell. The targeted test proves a failure immediately before activation preserves the exact prior latest receipt.
2. **Terminal tails contain no structural collection work.** Acquisition, cancellation, teardown, abandonment and session settlement construct results, reserve occurrence IDs, stage history and prepare registry targets before activation. After the first irreversible flip they use owned scalar fields and writes to already-existing preallocated array indices. No key insertion/deletion, array growth/shift, hashing, allocation, callback, await or result construction follows.
3. **Reader registries are completely preallocated.** Factory creation allocates 64 active cells and a 32-cell settled ring. Session creation selects an existing null active cell before transition and constructs its immutable tombstone in advance. A failed post-registration consume clears that same cell before returning the error.
4. **Full and wrapped ring settlement is deterministic.** Preparation validates the exact active cell, selects the current cursor and computes count/cursor before activation. Commit overwrites one existing settled cell, clears one existing active cell, then assigns count/cursor scalars. At capacity this evicts exactly the oldest indexed tombstone and advances FIFO order. The stress test covers a full ring, failures before selection and activation, retry, more than one additional ring of mixed release/reconcile churn, uniqueness, oldest-to-newest inspection and zero live ledger authority.
5. **Reconciliation remains correct across compaction.** It searches fixed-size active and settled arrays. A still-live session remains discoverable regardless of settled-ring wrap. A settled retained tombstone resolves to an owner whose session scalar rejects replay; an evicted settled ID is no longer factory-indexed, as required by the explicit bounded policy. Held nominal session owners retain their O(1) terminal receipt even after ring eviction.
6. **Bounds are honest in the in-memory model.** Active lookup scans at most 64 cells; reconciliation scans at most 96; settled inspection returns at most 32 IDs; receipt history remains capped at 33 stored entries and latest lookup is O(1). Ring wrap does not reuse session or operation identities because the checked shared ordinal remains monotonic.

## Findings

### P2 gate defect — pinned test does not typecheck

Line 515 calls `assert.strictEqual`, but the local strict assertion type supports `equal` rather than `strictEqual`. Runtime Node accepts the call, which is why 20 tests pass, but the contracted experiment typecheck fails. The smallest append-only correction is a new attempt changing that assertion to the supported strict assertion form, then re-pinning and reproducing all four gates. No source semantic change is indicated.

### Explicit bounded-evidence behavior

The ring intentionally retires factory-indexed lookup for the oldest already-settled session. That is not silent loss under this candidate's stated contract because terminal evidence remains attached to the nominal session owner and active sessions are never selected for eviction. A future durable audit requirement that must query every historical session by factory plus ID would require a separate governed archive owner; it must not silently enlarge this fixed in-memory ring.

### Platform and durability boundary

The proof relies on ordinary, module-owned mutable records and dense preallocated arrays: writes to existing fields/indices are treated as the no-throw scalar tail. It does not prove process-crash atomicity, authentic owner issuance, canonical-byte provenance or hostile platform storage. Those remain correctly deferred.

## Readiness decision

**Semantically, the in-memory lifecycle protocol is ready to become the baseline for exhaustive payload/storage boundary testing.** The two attempt-0006 P1s are corrected, full/wrap behavior is bounded and retry-safe, reconciliation remains valid, and no candidate-internal P1 was found in the reviewed transition model.

**The frozen attempt 0007 itself is not gate-clean and should not be used as a formally completed evidence attempt** until the one-line test typing defect is corrected append-only and all pins/gates are reproduced. After that correction, the next experimental phase may cover row/release/path/byte `limit-1/limit/limit+1`, detached/resizable/shared/subclassed/offset typed arrays, copy/hash failures, aggregate overflow and ledger/receipt conservation. This is readiness only for that research matrix—not for benchmark, approval, adoption or production.

## Disposition

No runtime P1 is identified in attempt 0007's narrow correction. One P2 static-gate defect remains. No approval or lifecycle advancement claim is made.
