# PUBINV01 attempt 0004 independent review — 2026-08-25

## Scope and immutable pins

Independent, read-only review of `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0004` against `CONTRACT.md`, the attempt-0003 contract adjudication, and the attempt-0003 independent review. No candidate or lifecycle file was changed.

- `IMPLEMENTATION.md`: `d428d55867e83e9934061d3210150ffe69d4ff31878a1aa6c7a66d31f4bcf24a`
- `README.md`: `469816c9df7093acd199907a132ac7af8754b0a3fcc997d672249ca3a510bc54`
- `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0004/src/complete-publication-inventory-owner.ts`: `c518a2c598f2ea3dd10746421208edaac0b328506937a849828b12217422d1f7`
- `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0004/tests/complete-publication-inventory-owner.test.ts`: `dda768f1ab089463a87e02890a34b098dc7cad5ab029cc50376ae8ec90b62d8a`

## Reproduced gates

- Focused Node test: **11/11 pass**.
- `npm run typecheck:experiments`: **pass**.
- `npm run experiments:verify`: **pass** (`89` active benchmarks, `123` test oracles, `69` browser fixtures, `6` rejected candidates, `2` retired evidence records).
- `npm run governance`: **pass** (`1902` contracted exports; production imports approved).

These gates establish deterministic behavior for the covered experimental fixtures only. They are not an approval or lifecycle claim.

## Corrections established

1. **Exact-kind and distinct reservation is corrected.** Each positional argument is resolved only in its nominal kind map, all four slots must be distinct, and all factory/generation/status checks and the checked next counter occur before the first reservation mutation. The exhaustive 24-permutation matrix (identity accepted, 23 rejected), duplicate-position cases, and nominal Proxy cases preserve a zero reservation count on rejection.
2. **The raw stand-in decoder is materially stricter.** Frozen ordinary records and dense frozen ordinary arrays require exact own string keys, no symbols, data descriptors, expected enumerability and no adornments. The new tests cover symbols, non-enumerables, accessors, extra keys and custom array keys without invoking getters.
3. **Path/contract compatibility is corrected for the governed fixture grammar.** A real one-segment `AX-AST-135` identity is accepted, and the portable path boundary is 1024 code units with 1025 rejected. The prior portable-path and strict global duplicate policy remains.
4. **The reader surface is now honest about its implemented authority.** Consumption returns one parent session only. Summary, release, file, byte-copy and Project-lock reads all require that live parent. The previous decorative child capabilities are absent.
5. **Reconciliation is nominal and replay-fenced in the covered model.** The factory-owned private session registry can recover by exact session ID; release or reconcile removes the registry entry, and a second settlement attempt rejects. The expanded Project-lock reader exposes Project/revision, release-set, generation, inventory, membership and lock fences plus pins through the parent session.
6. **Ledger snapshots are reproducible for covered receipts.** Receipts freeze before/after scalar ledgers and their fixed-order hashes. Acquisition IDs include a monotonically allocated ordinal and are distinct in the covered factory generation. Counters and bytes balance in the exercised success, cancellation, abandonment, release, reconciliation and four injected-failure paths.

## Remaining P1 findings

### P1 — terminal commits are not uniformly no-throw after the first irreversible transition

Several terminal paths perform fallible registry/receipt operations after scalar/status authority has changed:

- Acquisition commit registers subordinate slots, then mutates ledger/acquisition status and pending-byte state, then calls `terminalReceipts.set`.
- Acquisition cancel, authority teardown, inventory abandonment, reader release and reconciliation mutate status/counters before `terminalReceipts.set`.
- Reader release deletes the session registry after settlement; reconciliation stores the receipt and then deletes the registry.
- `commitSettlement` uses `Object.assign` and then changes inventory status; callers subsequently perform map operations.

`WeakMap.set`, `Map.delete` and receipt-map insertion are not part of a proven allocation-free/no-throw scalar tail. A failure after settlement can therefore leave committed authority/counters without the promised queryable receipt or with stale reconciliation registration. Current failpoints stop before commit and do not inject at these post-transition boundaries. The smallest correction is to preallocate and register inactive terminal records and all registry state before the first irreversible flip, then use a genuinely scalar, owned-data tail with no property lookup, allocation, hashing, callback, map operation or generic assignment afterward. Tests should inject every pre-tail operation and prove either the exact prior state or the exact terminal state plus receipt.

### P1 — composition rollback/failure receipt identity and availability are not transaction-grade

Composition failure constructs and inserts its receipt only after rollback. Receipt allocation, hashing or four `WeakMap.set` operations can fail after rollback, leaving no durable failure evidence. In addition, every composition failure in the same factory generation uses the same `identity` and `operationId`; independent attempts and replay are therefore not distinguishable. This does not meet the adjudicated requirement for a unique operation/reservation identity and prebuilt immutable rollback receipt. Allocate a composition operation ID/ordinal and inactive rollback record before reservation, bind it to the exact four-owner set, and make activation part of the same no-throw terminal protocol.

## P2 findings and explicit limitations

1. **Receipt fields overstate subordinate-set meaning.** Generic settlement receipts compute `subordinateSetSha256` as `sha256(identity)`, and acquisition cancellation passes the factory ID rather than the acquisition/subordinate-set identity. This is deterministic but is not an authenticated digest of the four subordinate owners. Rename the field for non-set operations or bind it to the acquisition's actual set digest.
2. **Failure history is single-slot, not append-only.** An acquisition commit failure is queryable until cancellation; cancellation overwrites that failure receipt under the acquisition owner. If both failure and terminal settlement must remain auditable, expose a stable operation-indexed receipt ledger rather than a last-receipt slot.
3. **Raw fixture decoding is not a Proxy-safe authority boundary.** `Object.getPrototypeOf`, `Object.isFrozen`, own-key and descriptor reflection can execute Proxy traps, and direct array `length` observation remains trap-capable. The nominal APIs reject Proxy wrappers without traps because private-map lookup is the boundary, but raw fixture input still lacks authentic canonical-byte/issuer authority and a module-wide reentrancy guard. This is an explicit research/platform gap, not cured by exact descriptors.
4. **Composition receipts remain asymmetric.** Successful inventory composition returns an owner without a commit receipt, while failed composition writes one shared failure receipt onto subordinate tokens. The intended receipt lookup and retention model should be specified consistently.

## Limit/storage and benchmark disposition

Attempt 0004 is **not benchmark-ready**. The next evidence should first be a hostile limit/storage and transition suite: every per-record and aggregate ceiling at `limit-1/limit/limit+1`; offset views; detached/resizable/shared/subclassed storage; cumulative byte overflow; every reservation/registration/receipt failpoint; repeated failure/cancel/reconcile sequences; and ledger conservation after each case. Authentic manifest/evidence/snapshot/Project-lock adapters and canonical-byte evidence remain external prerequisites.

Only after the terminal-tail and receipt-identity P1s are corrected and that hostile suite passes would a benchmark be meaningful. It must measure the integrated authentic-owner path, exact validation, copying/hashing, inventory composition and settlement bookkeeping; an owner-only fixture timing would not satisfy the publication workflow budget.

## Disposition

Attempt 0004 closes the attempt-0003 positional-kind defect, removes decorative reader authority, strengthens raw exactness and adds useful reconciliation/receipt evidence. It remains **experimental and ineligible for approval or lifecycle advancement** because terminal transitions are not yet proven no-throw/receipt-complete and composition failure lacks unique, prebuilt transaction evidence. No approval claim is made.
