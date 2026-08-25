# NTRENAME01 v2 experimental contract amendment

This amendment does not replace or reinterpret the hash-bound v1 experiment. It records a distinct isolated experiment.

The retained destination handle caused `NtSetInformationFile(FileRenameInformation=10)` replacement to return
`STATUS_ACCESS_DENIED` while preserving both prior and staged objects. The v2 experiment therefore uses the documented
`FileRenameInformationEx` information class value 65 only when a prior object is retained, with flags
`FILE_RENAME_REPLACE_IF_EXISTS` (`0x1`) and `FILE_RENAME_POSIX_SEMANTICS` (`0x2`). Create-new publication remains on
class 10. Class 66 and bypass-access-check flags are forbidden.

Because class 65 is scoped to Windows 10 version 1709 and later, the v2 handshake raises the minimum build to 16299.
The x64 ABI oracle independently binds offsets 0, 8, 16, and 20, total fixed structure size 24, class 10 for create,
class 65 for retained-prior replacement, and the exact two replacement flags.

The handshake owns one retained fixed local NTFS root capability. Staged, prior, final, and staged-link reconciliation
opens are all relative to that handle. The prior handle and its ID/hash remain live through mutation. Authorities bind
session/client/server nonces, candidate and tool hashes, operation, exact leafs, and a maximum five-minute expiry.
No path fallback, retry, remote/non-NTFS execution, reparse authority, or power-loss durability claim is allowed.

The unchanged performance requirement remains full-adapter P95 at or below 5 ms. The v2 experiment fails that budget
and is ineligible for verification.
