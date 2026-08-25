# Aggregate evidence release authority

Status: candidate only

`createAggregateEvidenceReleaseAuthority(digest)` returns `load(aggregate)` and `bindProjectLock(release, projectId, expectedRevision)`. Load requires sorted unique capability IDs and complete release rows. Each E is the digest of canonical P-final, P-template and sorted exact output inventory. All rows share one release ID. The aggregate publication hash is the digest of the canonical verified release set.

Direct E, missing chain members, mixed release IDs, substitutions, duplicate or unsorted IDs, mutable/accessor input, unsafe paths and malformed hashes fail before output. Project binding returns a frozen handoff containing Project ID, expected and next lock revision and aggregate publication hash; it never edits a Project.
