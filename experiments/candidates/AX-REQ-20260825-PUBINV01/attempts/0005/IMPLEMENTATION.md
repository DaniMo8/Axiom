# PUBINV01 attempt 0005 implementation record

## Correction target

Attempt 0004 could change status or scalar ledgers before fallible receipt and registry mutations completed.
Its composition failures also reused an operation identity, overwrote prior receipts, and did not bind the
receipt to the exact four subordinate identities.

## Implemented protocol

- Every nominal receipt owner receives an append-only private history before it can become live.
- A terminal operation fully constructs its frozen receipt, appends an inactive entry, performs all relevant
  WeakMap/Map work, then activates the receipt and applies only owned scalar/status assignments.
- Inactive entries are not observable through `readTerminalReceipt` or `readReceiptHistory`; a failed
  pre-tail operation therefore leaves the prior externally visible state. Retrying appends another entry and
  activates only the completed event.
- Acquisition commit performs subordinate registration and receipt staging before changing acquisition,
  owner, lease, byte, or status scalars.
- Cancellation uses its acquisition identity, rather than the factory ID, for its settlement identity.
- Composition validates exact positional owners, allocates a monotonic operation identity before reservation,
  computes a length-prefixed digest of the four exact private subordinate identities, and stages an immutable
  rollback receipt on all four owners before reservation. Rollback activates that same prebuilt evidence.
- Inventory/session settlement stages history before terminal changes. The session registry is append-only;
  settled entries remain nominal tombstones and replay is rejected from the session's scalar state.
- Generic object assignment was removed from the terminal settlement tail.

## Test evidence

The focused suite retains all 11 attempt-0004 cases and adds hostile coverage for:

- acquisition subordinate-registration and receipt-registration boundaries;
- cancellation, authority teardown, inventory abandonment, reader release, and reconciliation receipt stages;
- inventory owner registration and composition rollback;
- reader WeakMap and registry registration boundaries;
- retry after every injected pre-tail failure;
- append-only failure-then-cancel history ordering;
- distinct repeated composition operation IDs;
- exact four-owner subordinate digest reconstruction;
- rollback before/after ledger equality and zero reservation conservation.

## Explicit limits

This attempt uses experimental in-memory stand-ins and JavaScript allocation behavior. It does not provide
authentic registry/canonical-byte adapters, durable process-crash recovery, a hostile storage/ceiling matrix,
integrated performance evidence, independent approval, publication, or adoption. Those remain later gates.
