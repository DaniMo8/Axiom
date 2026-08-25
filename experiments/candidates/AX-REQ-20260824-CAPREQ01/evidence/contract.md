# Candidate contract

The candidate exposes an owned ledger, revision-fenced prepare/commit/abort mutation, immutable snapshot query, canonical encode/decode, and deterministic gate projection.

Records bind a stable requirement ID, originating validated command ID, one to 64 stable typed targets, requested contract constraints, optional capability request ID, explicit fallback behavior and limitations, lifecycle status, and retry policy. Consequential retry is always review-only and never executable by this authority.

Unresolved required records block readiness, Play, and Build. Unresolved records with an approved fallback produce warnings and do not block unless the record explicitly requires the unavailable behavior. Problems and blockers are sorted by requirement ID. Candidate or experiment module paths are rejected.

The Project-v2 adapter owns canonical ledger bytes in an `AXPROJECTCAPREQ1` extension and reconstructs an independent ledger. Compatibility projection requires every stable target to remain present and every retry-ready requested contract to exist in the exact Project capability lock. Standalone closure receives only revision and resolved/dismissed/fallback requirement IDs; unresolved or stale requirements reject before compilation.

The 4,096-record cold projection benchmark measured 0.782 ms P95 over 100 samples after 20 warmups on Node.js 22.21.0, within the provisional 25 ms P95 budget. This local result is candidate evidence, not independent approval evidence.
