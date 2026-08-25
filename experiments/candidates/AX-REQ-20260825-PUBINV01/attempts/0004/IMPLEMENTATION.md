# Attempt 0004 implementation note

The lifecycle is `acquisition-reserved -> committed four-owner set ->
composition-reserved -> inventory-owner -> parent-reader-session -> settled`.
Every terminal cancellation, teardown, abandonment and session release returns a
frozen receipt. Generation advancement checks every subordinate kind, acquisition
and composition reservation, consumed subordinate, owner, session, lease and byte.

Raw manifest processing performs a complete exact-schema/count/path/length/aggregate
pass before any byte copy or hash. Membership hashing uses a fixed length-prefixed
emitter and cannot invoke inherited `toJSON`. Candidate failpoints precede terminal
no-throw commits so failures retain or restore the caller's nominal authority.

Each positional subordinate resolves through its exact kind-specific WeakMap and all
four identities must be distinct before reservation. The parent session is the only
read authority; decorative child tokens were removed. Receipts bind unique operation,
factory, acquisition/subordinate/session and generation identities plus frozen full
ledger projections. Nominal receipts remain queryable, and live-process reader loss
has an explicit factory/session-ID reconciliation receipt.

Raw records and arrays must be frozen exact ordinary descriptor sets with no symbols,
non-enumerables, accessors or adornments. Traversal is indexed without caller iterator
methods. Reflection cannot prove raw JavaScript is not a Proxy, so raw Proxy safety is
still an explicit stand-in limitation pending authentic decoded authority adapters.
Paths use the governed 1,024-unit ceiling; the local registry stand-in admits
AX-AST-135, AX-TOOL-CAP-003 and AX-TOOL-CAP-015.
