# NTRENAME01 bounded contract

Status: contracted design only. Candidate implementation is forbidden until the lifecycle reaches `experimental`.

## Boundary

`createWindowsNtHandleRelativeReplaceAdapter(nativeHost)` returns one bounded adapter. `publish` consumes a frozen,
one-use operation authority containing candidate/tool hashes, OS build, local NTFS volume serial, retained staged-file
and destination-directory handle identities, staged ID/hash, optional prior destination ID/hash, a canonical destination
leaf, nonce, expiry, and fallback refusal policy.

The native host must retain both handles for the complete call. The staged file is opened without overlapped I/O, with
read/write/delete authority, delete sharing, `FILE_FLAG_OPEN_REPARSE_POINT`, and `FILE_FLAG_WRITE_THROUGH`. It is flushed
and revalidated immediately before `NtSetInformationFile`. The directory handle is the exact previously verified local
NTFS directory authority. No path reopen may replace either handle authority before mutation.

## Native call and layout

Use `NtSetInformationFile(stagedHandle, ioStatusBlock, renameBuffer, renameLength,
FileRenameInformation /* 10 */)`. `FILE_RENAME_INFORMATION.ReplaceIfExists=true`, `RootDirectory` is the retained
directory handle, `FileNameLength` is the even nonzero UTF-16 byte length excluding a terminator, and `FileName` is one
validated relative leaf. On x64 the tested layout must independently assert offsets 0, 8, 16, and 20 before execution;
the call length is `FIELD_OFFSET(FileName) + FileNameLength` with overflow checked.

The handle is synchronous. `STATUS_PENDING` is refused in the initial scope rather than adding undocumented waiting or
cancellation behavior. Success requires returned `NTSTATUS == STATUS_SUCCESS`, `IO_STATUS_BLOCK.Status ==
STATUS_SUCCESS`, and agreement between them. Any disagreement is `ntstatus-completion-mismatch` and forces
reconciliation without retry.

## Stable status classification

- `0x00000000`: `success-pending-reconciliation`
- `0xC0000004`: `information-length-mismatch`
- `0xC000000D`: `invalid-native-parameter`
- `0xC0000022`: `native-access-denied`
- `0xC00000D4`: `cross-volume-refused`
- `0xC0000033`: `invalid-object-name`
- `0xC0000035`: `destination-collision`
- `0x00000103`: `asynchronous-completion-unsupported`
- every other value: `unknown-ntstatus-refused`

The receipt retains both unsigned 32-bit status values in canonical hexadecimal. An optional
`RtlNtStatusToDosError(status)` number is diagnostic only. It never changes classification, authorizes retry, or hides an
unknown status.

## Reconciliation and failure

After any attempted call, reopen only through the retained directory authority and compare volume/file ID, link count,
and SHA-256. Return exactly one state: `published`, `prior`, or `foreign`. `published` requires final identity/hash equal
to the staged object and absence of the staged leaf. `prior` requires the bound prior identity/hash and intact staged
object. Every missing, mixed, aliased, or contradictory state is `foreign`. No automatic consequential retry is allowed.

Reject before mutation on invalid/expired/replayed authority, unsupported OS/export/architecture/filesystem, UNC/device
or remote authority, cross-volume identity, reparse/mount/hardlink ambiguity, noncanonical leaf, stale identity/hash,
missing DELETE or directory authority, buffer overflow, or mutable adapter input. A refusal preserves staged evidence.

## Ownership, allocation, and performance

The adapter owns copied immutable protocol records, one bounded native buffer, one IO status block, and one receipt. It
borrows but never duplicates, closes, serializes, or exposes caller handles. One operation is in flight; there is no
polling, queue, retry, global current directory, or path fallback. Complexity is O(B) for hashing B bounded bytes plus
constant native calls. The editor-only P95 budget is 5 ms over 300 local NTFS samples after 50 warmups.

## Compatibility and fallback

Initial evidence is limited to explicitly recorded x64 Windows 10 1607-or-later builds and local same-volume NTFS.
Success establishes handle-relative namespace replacement and observed staged write-through only. It does not establish
strict power-loss durability. Decline and retain the staged artifact rather than using WINMOVE01, WINHANDLE01's absolute
control, `MoveFileExW`, `ReplaceFileW`, path-based rename, remote/non-NTFS execution, or weakened status reconciliation.

