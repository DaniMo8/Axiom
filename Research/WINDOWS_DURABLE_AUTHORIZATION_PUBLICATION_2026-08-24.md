# Windows durable authorization and publication research

Status: primary-source research; not approval or implementation authority  
Date: 2026-08-24

## Question

Can Axiom truthfully durably publish one-use authorization and aggregate capability releases on Windows within the current pure-Node implementation and its latency budgets?

## Primary-source findings

- Node's file-system API exposes file-handle synchronization and exclusive create flags, while noting that open flags and directory behavior are platform-specific. Node does not expose a documented write-through rename option equivalent to the Windows native move flag. Source: https://nodejs.org/api/fs.html
- Windows `MoveFileEx` supports `MOVEFILE_REPLACE_EXISTING` and `MOVEFILE_WRITE_THROUGH`. Microsoft documents that write-through does not return until the move is completed on disk, with the flush occurring at the end of a copy operation. Source: https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexa
- Windows `ReplaceFile` is the platform operation intended to replace one file while preserving selected attributes and optionally retaining a backup. Source: https://learn.microsoft.com/en-us/windows/win32/fileio/moving-and-replacing-files
- Windows `SetFileInformationByHandle` with `FileRenameInfo` renames the file identified by an open handle, and `FILE_RENAME_INFO.RootDirectory` may bind a relative destination to an open directory handle. This is the appropriate research direction for closing the verified-object/path substitution window left by `MoveFileExW`. Microsoft does not document a write-through flag for this API, so handle-relative identity safety must not be misrepresented as power-loss durability. Sources: https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-setfileinformationbyhandle and https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_rename_info

## Current evidence

The isolated EVIDAUTH1 pure-Node candidate requires two causally ordered durable barriers: an exclusive intent must exist before a decision, and the exact terminal receipt must be durable before success or recovery promotion. The optimized two-barrier experiment measured 14.3766 ms P95 against the unchanged 10 ms contract. Removing either barrier would weaken replay or crash guarantees and is rejected. The isolated release-set executor also cannot claim Windows rename/directory durability when directory synchronization returns `EPERM`.

## Decision

Do not loosen the existing budget or claim Windows crash durability. Keep the candidates experimental. `MoveFileExW` write-through is path-based and therefore cannot by itself prove that a handle-verified staged object is the object renamed. Research a governed handle-relative `SetFileInformationByHandle(FileRenameInfo)` adapter for identity safety, paired with separately proven file and directory durability. Because the handle-relative API has no documented write-through flag, strict publication must remain unavailable until the combined protocol passes abrupt-process and restart testing. Compare it against the pure-Node fallback; that fallback may be slower or decline publication rather than silently reducing durability.

Any new adapter must enter the normal discover → research → contract → experiment → verify → validate → adopt lifecycle. This note does not authorize native code, dependency installation, performance-baseline changes, or production imports.
