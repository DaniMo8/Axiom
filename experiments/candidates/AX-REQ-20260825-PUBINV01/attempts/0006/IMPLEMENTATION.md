# PUBINV01 attempt 0006 implementation record

## Correction target

Attempt 0005 reused receipt identities for repeated acquisition failures, used generic counter kinds for
some subordinate settlements, retained unbounded active/inactive histories and session tombstones, and
implemented latest/history queries with unbounded proportional work.

## Implemented protocol

- `reserveReceiptOccurrence` allocates a checked monotonic factory-wide ordinal and hashes factory,
  generation, ordinal, operation class, and exact subject identity into every operation ID.
- Settlement subjects are the exact acquisition ID, private subordinate ID, inventory ID, composition
  operation ID, or session ID. A composition failure shares one occurrence across its exact ordered four owners.
- Per-owner admission compacts only inactive staging entries. It never drops active receipts and rejects at
  the fixed active ceiling before operational mutation.
- Failure paths reserve the owner's final slot for a terminal cancellation or teardown, preventing evidence
  exhaustion from stranding live authority.
- Receipt activation updates a private O(1) latest-receipt index. Ordered history remains bounded by the
  fixed active-plus-inactive ceiling.
- The session registry separates active sessions from bounded FIFO settled tombstones. Compacted registry
  tombstones do not remove WeakMap-bound receipt history from still-held nominal session tokens.
- Active-session admission and settled-tombstone limits are explicit exported constants; inspection exposes
  counts without exporting mutable state.

## Added hostile evidence

- 31 repeated composition failpoint retries produce 31 distinct occurrence IDs with one exact subordinate
  set, preserve every active receipt, conserve reservations, and refuse the next retry before ordinal or
  ledger mutation; four exact subordinate teardowns then consume the reserved terminal slots.
- Every subordinate teardown receipt is matched to the corresponding private identity carried by the
  composition receipt rather than to its generic ledger-counter kind.
- Ninety-six acquire/compose/consume/release cycles keep tombstones at 32, retain terminal evidence through
  all 96 nominal session tokens, produce globally unique settlement IDs, settle all ledgers to zero, and
  allow generation advancement.

## Explicitly deferred

Authentic approved adapters and provenance, exhaustive byte/path/storage limit tests, integrated benchmark,
allocation/process-death durability, independent approval, publication, adoption, and originating-command
resume remain outside attempt 0006.
