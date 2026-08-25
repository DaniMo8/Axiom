# RELSET01 attempt 0004

Append-only in-memory correction of attempt 0003. Receipt ledger hashes now bind
live authority counts, cleanup-operation reservations, evidence registry counts
and configured ceilings. Operation receipts also bind their exact terminal subject
and full reproducible before/after ledgers.

Publication-generation owners are fenced to the generation and epoch at which they
were issued and are invalidated by advancement. Permanent evidence exhaustion now
returns a stable `EVIDENCE_CAPACITY_EXHAUSTED` failure plus an immutable refusal
projection explicitly marked non-retryable until a governed archive or replacement-
factory authority exists. It does not silently delete replay tombstones.

The raw stand-in distinguishes planned/nonterminal, rolled-back and ambiguous
journal outcomes for state-machine testing. It remains an unauthentic experimental
issuer. Authentic durable editor/standalone journal adapters, independent terminal-
record verification, governed archive continuity and the unchanged cold 10 ms P95
performance gate remain external blockers. Nothing here is approved, published,
adopted or production-importable.
