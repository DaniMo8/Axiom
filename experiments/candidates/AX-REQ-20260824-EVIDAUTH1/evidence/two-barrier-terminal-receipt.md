# Two-barrier terminal receipt experiment

The durable intent remains the first exclusive fsync barrier. It binds the operation, subject, authority snapshot,
and expected receipt format before the second trusted-authority discovery and decision.

The complete receipt is written exclusively to `receipt.pending.json` and fsynced as the second barrier. Only then
is it atomically renamed to `receipt.json`. The final receipt is both payload and terminal marker; no separately
encoded completion file can disagree with it.

Interruption equivalence:

- Before intent fsync: no durable authority exists.
- After intent and before receipt fsync: recovery cannot invent a decision and fails closed.
- After receipt fsync and before rename: recovery validates the intent, current authority, operation and subject,
  then renames the exact pending bytes. It never regenerates the receipt.
- After rename but before return: replay reads and validates the exact terminal receipt.
- Concurrent replay waits for the terminal receipt and verifies the operation and subject.
- Changed-operation replay and tampered pending or terminal bytes reject.
- If a crash loses the directory rename, the already-fsynced pending receipt remains the recoverable authority;
  this matches the former pending-receipt plus completion-marker recovery model without a third payload.

The design preserves the existing filesystem durability model: the former completion file was fsynced, but its
parent directory was not separately fsynced. The new design adds no weaker directory-durability assumption.
