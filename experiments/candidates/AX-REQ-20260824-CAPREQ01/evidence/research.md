# Capability requirement ledger research

The approved Project-v2 foundations already provide stable typed IDs, canonical packages, revision-fenced commands, deterministic Problems projection, Play/build compilation, and exact capability-lock adoption. They do not provide durable ownership for an unavailable game-building intent.

The ledger must therefore be a cold Project authority rather than UI state, runtime state, or capability-request state. It stores no executable callback or candidate path. Its retry policy authorizes later review only; it cannot invoke the originating command. Problems/readiness/Play/Build projections are deterministic reads over the same immutable snapshot.

The simplest safe baseline is an immutable sorted record array replaced through expected-revision prepare/commit. A failed mutation preserves the prior revision. Project-v2 persistence stores canonical ledger bytes as an authored extension until a first-class manifest field is independently adopted.
