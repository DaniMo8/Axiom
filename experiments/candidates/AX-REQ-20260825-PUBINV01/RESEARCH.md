# PUBINV01 research

Status: research only. This grants no production authority.

The catalog discovery receipt distinguishes this request from `AX-TOOL-CAP-003`
and `AX-TOOL-CAP-015`. Those approved loaders validate manifests, evidence,
artifacts, gates, benchmarks and review facts, but return structurally forgeable
frozen projections. They do not issue one nominal owner proving the complete
publication generation, exact ordered membership, immutable artifact/evidence
byte leases, once-only consumption or Project-lock snapshot identity.

`AX-TOOL-CAP-020` and `AX-PRJ-164` provide adjacent Project lock/persistence facts,
but do not create this publication owner. They remain dependencies rather than
claimed composition matches. PUBINV01 is merge-linked supporting work for
AGGEVID1: it supplies authentic subordinate authority; AGGEVID1 still composes the
aggregate evidence release and Project handoff.

Attempt 0016 profiling provides the performance reason without redefining the
security reason. At 256 releases and 4,096 rows, the uninstrumented aggregate path
measured 45.2612 ms P95 and diagnostic descriptor/path preflight measured 19.3289
ms P95, the largest phase bucket. Instrumentation overhead means this is not causal
budget proof. It does show that another speculative hash or serializer rewrite is
poorly motivated.

The selected design is a factory-issued `CompletePublicationInventoryOwner` plus
bounded `ImmutablePublicationByteLease` and `ProjectCapabilityLockSnapshotOwner`.
The factory consumes approved loader results and a captured publication generation,
owns byte acquisition and identity fencing, preflights limits before allocation,
and exposes only nominal once-consumable handles. The aggregate verifier never
reflects over caller object graphs, accepts callbacks or trusts supplied hashes.

Standalone games do not depend on editor state. Standalone tooling reconstructs
the same owner from packaged canonical manifests/evidence and content-addressed
bytes through the same validated factory. If governed byte acquisition is absent,
creation declines and the current slower verifier remains a non-importing fallback.

Primary design record:
`Research/AGGEVID1_NOMINAL_INVENTORY_OWNER_DECISION_2026-08-25.md`.
