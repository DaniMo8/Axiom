# AGGEVID1 attempt 0012

Research-only fused single-host successor to attempts 0007 and 0011. V9 uses one descriptor/metadata pass retained in preallocated private release/output arrays and one copy/hash/canonical pass. The metadata pass validates exact frozen shapes, bounds, scalar grammar, paths, ordering, aggregate byte arithmetic, global output conflicts, evidence digests, and expected canonical evidence bytes/length before any caller source byte is copied.

The copy pass copies each artifact/evidence span once, hashes the owned copy, compares evidence with the precomputed canonical bytes, constructs the exact v7-compatible rows and digest, and registers the complete inactive aggregate before the terminal activation tail. Public inspection retains frozen scalar metadata and digests only; retained caller source/evidence bytes remain zero.

The directed attempt-0009 corpus is preserved, including its 79 accepted/rejected scenarios, golden digest, getter-zero boundaries, storage/path/collision/canonical hostility and Project binding cases. Nominal batch activation remains whole-batch and one-use.

Limitations: raw frozen fixture bytes remain a deliberately named oracle input. They are not authentic AX-TOOL-CAP-015 publication-inventory or immutable-lease authority. This experiment does not claim Proxy safety because JavaScript cannot reliably prove that an arbitrary object is not a Proxy. It claims no approval, publication, adoption or lifecycle transition.

The independent-size measurement used 30 fresh processes at exactly 256 releases and 4,096 output rows. Full-operation P95 improved to 49.4031 ms from attempt 0011's 72.6185 ms and attempt 0007's 57.491 ms, but still fails the unchanged 25 ms budget. Activation was 0.0962 ms P95. Memory figures are endpoint deltas only and do not claim peak-memory evidence.

Run:

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260824-AGGEVID1/attempts/0012/*.test.ts`
