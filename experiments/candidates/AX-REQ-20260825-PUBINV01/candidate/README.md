# PUBINV01 isolated experiment

This candidate implements factory-nominal experimental stand-ins for manifest, evidence, publication-snapshot and Project-lock authority, then issues one same-factory complete inventory owner with privately copied byte leases, generation and membership digests, once-only consume/read/release state, and a zeroable ledger. The consume/copy/release hot path performs only private WeakMap lookup and scalar/index checks; it never reflects over caller records.

These stand-ins are not adopted AX-TOOL-CAP-003, AX-TOOL-CAP-015, AX-TOOL-CAP-020 or AX-PRJ-164 owners. They exist only to test the proposed nominal boundary. No production or standalone authority may import them.

Known bounded gaps: interruption/failpoint cleanup before return, authentic filesystem/package immutable leases, automatic teardown of unconsumed stand-in leases, standalone/editor adapter parity, integrated AGGEVID measurement, and peak-memory evidence remain future experimental work.

The independent owner-only diagnostic used 30 fresh processes at 256 releases/4,096 rows. Cold stand-in plus inventory creation and settled release measured 39.6628 ms P95, already exceeding the combined 25 ms contract before AGGEVID work. Consume/release itself measured 0.1559 ms P95 and every ledger returned to zero. This is honest failed experimental evidence, not a lifecycle or budget pass.
