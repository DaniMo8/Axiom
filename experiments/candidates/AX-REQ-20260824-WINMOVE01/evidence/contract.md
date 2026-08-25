# Windows durable atomic replace contract

Status: contract only; no implementation or native dependency is authorized.

The capability is a cold Windows platform boundary. It accepts an independently supplied, version-pinned native host
and returns an opaque adapter. Publication requires canonical contained source/destination paths on the same local
volume, regular non-reparse files, exact expected identities and SHA-256 hashes, and a bounded staged file.

The operation order is fixed:

1. Open the staged file with write authority without following a reparse substitution.
2. Recheck file identity, volume identity, expected staged hash, destination identity/hash, and non-aliasing.
3. Call `FlushFileBuffers` on the exact staged-file handle and require success.
4. Recheck authority immediately before mutation.
5. Call `MoveFileExW` with exactly `MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH`; never enable cross-volume
   copy, delayed reboot, or an unsupported ReplaceFile write-through flag.
6. Reopen and verify the exact destination identity and SHA-256 hash, confirm the staged path is absent, and return an
   immutable receipt binding native-host hash/version, platform/filesystem, paths, prior and final identities/hashes,
   flags, timings, and native result/error codes.

Any uncertainty rejects without a success receipt. A failure before MoveFileEx preserves both files. An outcome-unknown
failure during/after MoveFileEx never retries consequentially: reconciliation reads both paths and identities and may
classify only prior, published, or foreign. Foreign/ambiguous state is retained for review.

The fallback is refusal: retain the fsynced staged bytes and decline durable publication. No JavaScript rename,
ReplaceFileW, copy/delete, automatic dependency installation, or relaxed performance budget may masquerade as this
contract.
