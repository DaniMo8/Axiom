# PUBINV01 attempt 0007 implementation record

## Implemented protocol

- Receipt history and an inactive mutable latest cell are both pre-registered before activation.
- The final receipt tail updates only the latest-cell receipt and history-entry active flag.
- Factories preallocate 64 active reader cells and a 32-entry settled FIFO ring.
- Each reader prepares its immutable tombstone at creation; settlement performs no `Map` mutation, array
  shift, array growth, or other registry operation after its activation boundary.
- Reconciliation scans fixed arrays, while inspection returns oldest-to-newest settled IDs.

## Hostile evidence

- Failure immediately before scalar receipt activation preserves the prior latest receipt and history.
- Full-ring failures before target selection and activation preserve the exact prior index; retry evicts only
  the oldest cell.
- More than one additional ring of release/reconcile churn proves wraparound, uniqueness, bounded retention,
  retained nominal receipts, and a zero live ledger.

Payload/storage maxima, authentic adapters, benchmarking, crash durability, and lifecycle advancement remain deferred.

