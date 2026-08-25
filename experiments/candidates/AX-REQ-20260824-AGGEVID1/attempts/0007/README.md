# AGGEVID1 attempt 0007

Append-only direct-oracle successor. It forks the reviewed v3 validation semantics
and verifies exact frozen descriptors, paths, limits, artifact/evidence bytes,
canonical pretty-newline evidence, collision rules and the final aggregate digest
once. Verification preallocates a complete inactive aggregate owner and returns
one opaque nominal batch owner. Activation performs two private state assignments
and returns the preallocated aggregate: no hash, canonicalization, callback,
getter-capable access, collection insertion or allocation occurs in that tail.

The parity suite pins v7 to the v3 digest and counts and retains hostile checks.
The owner retains metadata only and no source/evidence bytes. Caller-provided
bytes still stand in for missing authentic publication-inventory/immutable-lease
and platform-hash owners. Node's typed declarations do not expose the measured
one-shot hash API, so this attempt retains `createHash` rather than bypassing
type governance.

The 30-process 256-release/4,096-row benchmark applies the unchanged 25 ms P95
requirement to full verification plus activation. Any miss remains failed
evidence and grants no baseline change, approval, publication, adoption, Project
binding or originating-command retry authority.
