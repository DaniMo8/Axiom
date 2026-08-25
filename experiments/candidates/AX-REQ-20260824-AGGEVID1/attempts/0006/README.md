# AGGEVID1 attempt 0006

Append-only correctness correction. One factory issues a single nominal complete
verified-release-batch owner from the v3 exact-byte oracle. Aggregate composition
accepts that owner only, consumes it exactly once, and exposes no per-release
owners or rows that could represent a subset or cross-batch mix.

This closes attempt 0005's batch-completeness defect. It intentionally retains a
temporary v3 aggregate issuance and deep metadata inspection inside verification,
then hashes the aggregate again during composition. That duplicated work is a
known performance limitation, not a production design. The next optimized
attempt must replace the internal oracle only after byte-for-byte parity evidence.

The owner retains metadata/counts only and reports zero retained source bytes.
Node hashing and direct experiment bytes remain non-production mechanics. No
platform-hash, publication-byte, Project revision, approval, publication,
adoption, or originating-command authority is claimed.
