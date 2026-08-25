# PUBINV01 contract

Status: candidate contract. No implementation or approval is implied.

## Authority

`createCompletePublicationInventoryOwner(manifestAuthority, evidenceAuthority,
publicationSnapshot)` accepts only nominal approved dependency owners. It returns
one same-factory nominal owner binding release-set ID, publication generation,
ordered capability releases, exact file/byte totals, membership digest, immutable
byte leases and a Project capability-lock snapshot owner.

`consumeCompletePublicationInventory(owner)` is once-only and failure atomic. It
returns nominal read capabilities, not raw filesystem/editor/Project mutation
handles. Forged, spread, replayed, mixed-factory, stale-generation, partial or
already-consumed owners reject before proportional work.

## Limits and ownership

- 1–256 releases and at most 4,096 output rows.
- At most 64 MiB per file and 1 GiB checked aggregate leased bytes.
- Complete descriptor/count/length arithmetic before proportional allocation.
- Caller buffers are never transferred or retained.
- Every lease, reservation and inactive owner is ledgered and released exactly
  once on success, rejection, interruption or teardown.
- Final public projections contain stable IDs, counts and digests only.

## Determinism and failures

Canonical membership is ordered by exact contract/release identity. Equivalent
captured generations produce byte-identical projections and digests. Duplicate,
missing, conflicting, escaping, stale, mutable, accessor-bearing or over-limit
inputs produce stable failures and no owner. No fallback may trust raw caller
records, direct evidence hashes or partial membership.

## Performance

The unchanged gate covers cold owner creation plus one AGGEVID1 aggregate operation
at 256 releases/4,096 rows: P95 ≤ 25 ms in 30 fresh processes. Reused-owner,
instrumented, loader-only and aggregate-only measurements are separate diagnostics.
Peak memory, copied/leased/released bytes and owner-ledger zero must be reported.

## Compatibility

Editor and standalone use the same canonical factory contract. Platform byte
acquisition is an injected approved owner selected before factory construction,
never a caller callback. Unsupported platforms decline with an explicit fallback
limitation. Project adoption and originating-command retry remain separate reviewed
operations after aggregate publication.
