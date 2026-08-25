# PUBINV01 attempt 0006

Append-only experimental correction of attempt 0005's receipt-identity and retained-evidence findings.

Every attempted receipt event reserves a checked factory/generation occurrence ordinal before staging. The
resulting operation ID is unique even when the same failpoint is retried, while the receipt separately binds
the exact acquisition, subordinate, inventory, composition operation, or reader-session subject. Subordinate
teardown no longer identifies only a generic ledger counter kind.

Receipt owners retain at most 32 active entries and one inactive staging entry. Inactive entries may be
compacted before retry; active terminal evidence is never discarded. Failure-producing composition and
acquisition paths reserve one final capacity slot for cancellation or teardown, and capacity exhaustion is
reported before reservation, byte, authority, or operation-ordinal mutation. Latest receipt lookup is O(1),
and history scans/copies have a fixed 33-entry ceiling.

Factories permit at most 64 concurrent reader sessions and retain at most 32 settled registry tombstones.
Old registry tombstones compact in FIFO order, while terminal evidence remains reachable through each
nominal session token. Churn tests retain all live token evidence, conserve zero ledgers, and advance the
generation after settlement.

Run the focused experiment with:

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0006/tests/complete-publication-inventory-owner.test.ts`

This remains research-only candidate code. It is not an authentic adapter, exhaustive payload/storage
matrix, benchmark, process-crash protocol, approval, publication, or Project adoption claim.
