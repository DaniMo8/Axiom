# WINHANDLE01 error 87 interop oracle

Date: 2026-08-24. Status: negative evidence; no lifecycle eligibility change.

Disposable source-only builds tested the x64 `FILE_RENAME_INFO` ABI independently of the surrounding worker. The x64
field offsets are `ReplaceIfExists/Flags=0`, `RootDirectory=8`, `FileNameLength=16`, and `FileName=20`. The native
structure size is 24 because its overall alignment rounds the variable-tail declaration, but the variable UTF-16 tail
begins at byte 20. `FileNameLength` excludes a terminator.

The oracle tested both `FIELD_OFFSET(FileName) + FileNameLength` and an allocation based on aligned structure size,
with a zeroed trailing UTF-16 terminator. Both continued to return Win32 error 87 when `RootDirectory` was non-null and
the name was a single relative leaf. Granting generic write access to the directory handle and removing
`FILE_FLAG_OPEN_REPARSE_POINT` from that handle did not change the result.

The control changed only the rename target encoding: `RootDirectory=NULL` plus the absolute destination path, retaining
the same offsets, aligned allocation, staged handle, and `SetFileInformationByHandle(FileRenameInfo)` call. It returned
success and reconciliation proved the final file ID and SHA-256 equal to the staged object. This falsifies buffer layout
or P/Invoke signature as the primary cause on this host. The failure is specifically the non-null `RootDirectory`
relative-name path through `SetFileInformationByHandle`.

The candidate source was restored after the oracle. A path-based absolute-name fallback is not acceptable because it
would recreate WINMOVE01's ancestor-swap race. The next experiment should use the documented native
`NtSetInformationFile(FileRenameInformation)` boundary with an already-open root directory handle, or establish an
OS/version-specific explanation for the Win32 wrapper's rejection. It requires a contract amendment and fresh hostile
tests; it must not be silently substituted into this candidate.
