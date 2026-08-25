# PUBINV01 attempt 0004
# PUBINV01 attempt 0005

Append-only experimental correction of attempt 0004's receipt and terminal-transition findings.

This attempt keeps the exact-kind nominal owners, strict raw fixture decoder, governed portable-path grammar,
parent-only inventory reader, Project-lock reader, immutable byte-copy behavior, and generation fencing from
attempt 0004. It adds a pre-registered receipt protocol: every history/registry operation occurs before the
first terminal scalar or status transition, while an inactive receipt entry becomes queryable through one
owned scalar activation. Receipt history is append-only and queryable in occurrence order.

Composition allocates a unique operation ordinal and ID before reservation, binds rollback evidence to the
four exact subordinate identities, and prebuilds before/after ledger evidence. Reader reconciliation uses an
append-only nominal registry tombstone rather than a fallible post-settlement deletion.

Run the focused experiment with:

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0005/tests/complete-publication-inventory-owner.test.ts`

This is research-only candidate code. It is not an authentic adapter, benchmark, approval, publication, or
Project adoption claim. Process death and platform allocation failure remain outside this in-memory model.
Append-only isolated correctness experiment implementing the attempt-0003 P1 review.
It is not approved, adopted, benchmarked, authentic dependency authority or production
code. The raw acquisition boundary deliberately accepts only frozen exact ordinary
data and remains unable to prove non-Proxy status; authentic approved adapters remain
required before lifecycle use.

The binding `CONTRACT.md` says duplicate inputs reject. This attempt therefore uses
strict global path uniqueness rather than the later attempt-0002 design suggestion
to deduplicate identical shared outputs. That policy conflict requires a governed
contract amendment before an implementation may choose deduplication.

No performance claim or benchmark is made by this attempt.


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
