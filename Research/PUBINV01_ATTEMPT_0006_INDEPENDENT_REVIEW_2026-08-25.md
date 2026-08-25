# PUBINV01 attempt 0006 independent review — 2026-08-25

## Scope and immutable pins

Independent review of immutable `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0006` against `CONTRACT.md` and the attempt-0005 independent review. No candidate, production or lifecycle file was edited.

- `IMPLEMENTATION.md`: `5295fe5cca838f9158e5fe38d15db10df76802894a3e1e855a82fcab85c8f0a1`
- `README.md`: `b3fc7dd4154371034a3cb238f915bb5cf060111633eebc0f3e5f36b56335ec54`
- source: `69353915baf99cc272c4b56c3080515f2975f7fa1a4de30b519694a0e11a4c97`
- tests: `5ba896e5b69aba56ddfb8d5daa0ce12ab6882f434b44a7015b6de3fa6d45e199`

## Reproduced gates

- Focused Node suite: **18/18 pass**.
- `npm run typecheck:experiments`: **pass**.
- `npm run experiments:verify`: **pass** (`89` active benchmarks, `123` test oracles, `69` browser fixtures, `6` rejected candidates, `2` retired evidence records).
- `npm run governance`: **pass** (`1902` contracted exports; production imports approved).

These are experimental fixture gates only. No benchmark, approval or lifecycle claim is made.

## Corrections independently established

1. **Receipt occurrence identities are unique in covered operation paths.** `reserveReceiptOccurrence` checks the shared ordinal before mutation and hashes factory, generation, ordinal, operation and exact subject identity. Failed attempts burn rather than reuse an ordinal. Acquisition, failure, cancellation, exact subordinate teardown, inventory and exact session settlement now carry occurrence-specific operation IDs. Checked ordinal overflow refuses before changing `nextOrdinal`.
2. **Exact subject and set identities are retained.** Teardown uses the private slot identity rather than a counter-kind label. Acquisition IDs remain factory/generation/ordinal-bound; subordinate identities derive from that acquisition; the ordered set digest is length-framed and reproduced by tests. Composition failure binds that same exact ordered set.
3. **Receipt admission is bounded and cleanup capacity is deliberately reserved.** Histories retain at most 32 active plus one inactive entry. Admission compacts excess inactive attempts and reserves two slots for operations whose failure path may itself need evidence. At 31 active acquisition/composition failures, further risky work refuses while one final cancellation/teardown slot remains. Active evidence is not silently compacted by the receipt-history policy.
4. **Latest and full-history queries have fixed upper work.** Latest receipt lookup is intended O(1) through a private WeakMap. Full history filters/copies at most the fixed 33-entry storage ceiling and returns a frozen array. Nominality remains private-map based.
5. **Session retention is bounded in the modeled steady state.** Active sessions have a 64-entry ceiling; settled lookup tombstones retain a FIFO maximum of 32. Active and settled maps are distinct, so compacting old settled tombstones does not evict a live reconciliation target. The stress test settles many sessions, retains terminal receipt evidence through held nominal session owners and leaves no live ledger authority; generation advance after churn is therefore permitted by the scalar live-authority fence.
6. **Ceiling refusal is state-safe in covered cases.** Receipt admission and active-session count checks precede owner/status/ledger mutation. Tests cover the long retry ceiling, unique occurrences, exact subjects, deterministic cancellation after refusal, and session churn.

## Remaining P1 findings

### P1 — O(1) latest-receipt publication reintroduces a fallible post-transition operation

`activateReceipt` executes `entry.active = true` and then `terminalReceipts.set(entry.owner, entry.receipt)`. The active flip is the first externally relevant irreversible terminal-evidence transition; `WeakMap.set` is a potentially allocating/fallible registry operation after it. Every terminal path calls this helper immediately before ledger/status settlement. If that insertion throws, history reports an active terminal receipt while authority and ledger remain prior-state; alternatively latest-receipt publication can be absent. This regresses the no-fallible-work terminal-tail correction established in attempt 0005.

No current failpoint can inject between the two statements, so 18 green tests do not prove the claimed tail. The smallest correction is to pre-register an owned inactive latest-receipt cell before the tail. Both history and O(1) latest lookup should reference that cell; terminal activation then flips only owned scalar fields, followed solely by the already prepared status/counter assignments. No `Map`/`WeakMap` operation may occur afterward.

### P1 — FIFO tombstone compaction can discard prior evidence before a fallible insertion

At the 32-tombstone ceiling, `settleSessionRegistry` shifts the oldest ID and deletes its settled-map entry before inserting the new tombstone with `settled.set`. A failure/allocation error at the insertion loses the old factory-indexed tombstone while the current session remains live. There is no failpoint between shift/delete/set, and rollback cannot reconstruct the evicted entry from the now-mutated queue. This violates failure atomicity and the requirement that evidence not be silently lost.

Use a preallocated fixed ring/cell registry, or complete a fallible replacement registration before the irreversible eviction and activate the replacement/retirement using scalar indices. The transient and steady memory ceilings must be explicit. Add failpoints at compaction selection, replacement registration, old-entry retirement and active-to-settled transfer, proving exact prior or exact terminal state and FIFO order.

## P2 findings and exact boundary notes

1. **Generation does not reset the shared occurrence ordinal.** This prevents identity reuse across generations, but exhaustion at `Number.MAX_SAFE_INTEGER` permanently prevents later acquisition/session/receipt allocation even after clean generation advance. The contract should choose either a per-generation ordinal reset (safe because generation is hashed) or an explicit terminal factory-exhausted state and receipt.
2. **Inactive receipt compaction mutates private staging history before an admission refusal.** It preserves all active evidence and no public query can observe inactive entries, so this is not evidence loss in the current contract. The behavior should nevertheless be specified as aborted-attempt garbage collection and included in allocation accounting.
3. **Settled FIFO eviction intentionally removes factory/session-ID reconciliation lookup.** This is safe only because evicted sessions are already terminal and their receipts remain queryable through held nominal owners. If durable audit requires factory-indexed lookup without the owner token, a separate bounded archive authority is still missing.
4. **Raw/adopted authority remains external.** Authentic manifest/evidence/snapshot/Project-lock issuers, canonical bytes, Proxy-safe decoding, durable recovery and platform storage behavior are still explicit prerequisites.

## Readiness decision

The attempt 0006 policies demonstrate the right bounded model: unique occurrences, exact subjects, reserved cleanup capacity, fixed receipt queries, active-session admission and bounded settled lookup. However, the in-memory lifecycle is **not yet ready to proceed as the baseline for exhaustive payload/storage boundary testing**, because the latest-receipt activation and tombstone replacement P1s can each split evidence from authority before payload behavior is involved.

Correct those two transition protocols first and add the missing boundary failpoints. Once focused tests prove their exact prior-or-terminal outcomes, the resulting in-memory lifecycle can proceed to the combined payload/storage matrix: all row/release/path/byte boundaries, detached/resizable/shared/subclassed/offset buffers, copy/hash failures, aggregate overflow, receipt/session ceilings and ledger conservation. That decision would authorize only the next experimental evidence phase, not benchmarking, approval or adoption.

## Disposition

Attempt 0006 closes attempt 0005's unbounded-retention and occurrence/subject-identity findings in its normal modeled paths, but contains a terminal-tail regression and non-atomic tombstone replacement. It remains experimental and ineligible for lifecycle advancement. No approval claim is made.
